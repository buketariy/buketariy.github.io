from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]
FRONTEND = (ROOT / "index.html").read_text(encoding="utf-8")
WORKER = (ROOT / "src" / "index.js").read_text(encoding="utf-8")


class PublicOrderSecurityTests(unittest.TestCase):
    def test_public_frontend_does_not_contain_telegram_credentials_or_api_calls(self):
        forbidden = (
            "TELEGRAM_BOT_TOKEN",
            "TELEGRAM_CHAT_ID",
            "api.telegram.org",
            "sendMessage",
        )
        for value in forbidden:
            with self.subTest(value=value):
                self.assertNotIn(value, FRONTEND)

    def test_order_submission_uses_the_worker_route(self):
        self.assertRegex(FRONTEND, r"fetch\(['\"]\/api\/orders['\"]")
        self.assertIn('url.pathname !== "/api/orders"', WORKER)

    def test_telegram_delivery_uses_worker_environment_secrets(self):
        self.assertIn("env.TELEGRAM_BOT_TOKEN", WORKER)
        self.assertIn("env.TELEGRAM_CHAT_ID", WORKER)
        self.assertIn("https://api.telegram.org/bot", WORKER)
        self.assertRegex(
            WORKER,
            r"const telegramNotified = await notifyTelegramOrder\(env,",
        )

    def test_client_channel_choice_uses_the_same_order_route(self):
        self.assertRegex(
            FRONTEND,
            r"fetch\('/api/orders/'\+encodeURIComponent\(lastCreatedOrderId\)\+'/channel'",
        )
        self.assertIn(
            r"url.pathname.match(/^\/api\/orders\/(BK-[A-Z0-9]+)\/channel$/)",
            WORKER,
        )



    def test_public_order_rate_limit_runs_before_turnstile_verification(self):
        rate_limit = WORKER.index('INSERT INTO public_order_rate_limits')
        turnstile_verify = WORKER.index('https://challenges.cloudflare.com/turnstile/v0/siteverify')
        self.assertGreaterEqual(rate_limit, 0)
        self.assertGreaterEqual(turnstile_verify, 0)
        self.assertLess(rate_limit, turnstile_verify)
        self.assertIn('request_count<5', WORKER)
        self.assertIn('SHA-256', WORKER)


    def test_admin_login_is_rate_limited_and_payload_is_bounded(self):
        login_route = WORKER.index('if(url.pathname==="/api/admin/login"')
        rate_limit = WORKER.index('INSERT INTO admin_login_rate_limits')
        login_verify = WORKER.index('verifyPassword(password,employee.password_hash)')
        self.assertLess(login_route, rate_limit)
        self.assertLess(rate_limit, login_verify)
        self.assertIn('request_count<5', WORKER)
        self.assertIn('900000', WORKER)
        self.assertIn('Content-Length', WORKER)
        self.assertIn('Request too large', WORKER)
        self.assertIn('"admin_login_rate_limits"', WORKER)


    def test_order_status_transitions_allow_cancellation_with_inventory_reconciliation(self):
        status_route = WORKER[WORKER.index("const statusMatch=url.pathname.match"):]
        self.assertIn('new:["accepted","cancelled"]', status_route)
        self.assertIn('accepted:["in_progress","cancelled"]', status_route)
        self.assertIn('in_progress:["completed","cancelled"]', status_route)
        self.assertIn('completed:[],cancelled:[]', status_route)
        self.assertIn("Недопустимый переход статуса", status_route)

    def test_admin_status_dropdown_only_shows_server_allowed_transitions(self):
        admin = (ROOT / "admin" / "index.html").read_text(encoding="utf-8")
        self.assertIn('filter(([k])=>k===o.status||({new:["accepted","cancelled"],accepted:["in_progress","cancelled"],in_progress:["completed","cancelled"],completed:[],cancelled:[]}[o.status]||[]).includes(k))', admin)


    def test_repeating_current_order_status_is_idempotent(self):
        status_route = WORKER[WORKER.index("const statusMatch=url.pathname.match"):]
        same_status = 'if(body.status===order.status)return json({ok:true,updated:false});'
        self.assertIn(same_status, status_route)
        self.assertLess(
            status_route.index(same_status),
            status_route.index("VALUES (?,'status_changed',"),
        )

    def test_order_composition_and_price_changes_are_audited(self):
        self.assertIn("'item_added'", WORKER)
        self.assertIn("'price_confirmed'", WORKER)
        self.assertIn("'comment_reviewed'", WORKER)
        self.assertIn("'status_changed'", WORKER)
        self.assertIn("actor_employee_id,actor_name", WORKER)

    def test_all_admin_mutations_have_a_central_origin_guard(self):
        guard = 'if(!["GET","HEAD","OPTIONS"].includes(request.method)&&!sameOrigin(request,url))'
        self.assertIn(guard, WORKER)
        admin_route = WORKER.index("async function adminRoute")
        login_route = WORKER.index('if(url.pathname==="/api/admin/login"', admin_route)
        session_check = WORKER.index("const session=await validAdminSession", admin_route)
        guard_index = WORKER.index(guard, admin_route)
        self.assertLess(login_route, guard_index)
        self.assertLess(guard_index, session_check)


    def test_inventory_deduction_requires_every_recipe_and_commits_before_status_change(self):
        status_route = WORKER[WORKER.index("const statusMatch=url.pathname.match"):]
        missing_recipe_guard = 'if(missing.length)return json({ok:false,error:"Нельзя перевести заказ в работу: не настроена рецептура'
        inventory_batch = 'if(statements.length)await env.DB.batch(statements);'
        status_update = 'UPDATE orders SET status=?,updated_at=datetime'
        self.assertIn(missing_recipe_guard, status_route)
        self.assertIn('if(!(lines.results||[]).length)', status_route)
        self.assertIn(inventory_batch, status_route)
        self.assertLess(status_route.index(missing_recipe_guard), status_route.index(inventory_batch))
        self.assertLess(status_route.index(inventory_batch), status_route.index(status_update))

    def test_system_check_requires_inventory_triggers_and_indexes(self):
        system_check = WORKER[WORKER.index('if(url.pathname==="/api/admin/system-check"'):WORKER.index('if(url.pathname==="/api/admin/alerts"')]
        for trigger in (
            "trg_inventory_return_limit",
            "trg_inventory_consume_guard",
            "trg_inventory_consume_balance",
            "trg_inventory_return_balance",
            "trg_inventory_return_batch_guard",
        ):
            self.assertIn(trigger, system_check)
        for index in (
            "idx_inventory_batches_item_fifo",
            "idx_inventory_movements_item_date",
            "idx_inventory_movements_order",
            "idx_inventory_recipes_product",
            "idx_cash_transactions_date",
            "idx_cash_transactions_order",
            "idx_public_order_rate_limits_window",
            "idx_admin_login_rate_limits_window",
        ):
            self.assertIn(index, system_check)
        self.assertIn("missingTriggers.length===0", system_check)
        self.assertIn("missingIndexes.length===0", system_check)



    def test_worker_static_assets_exclude_source_and_operational_files(self):
        assetsignore = (ROOT / ".assetsignore").read_text(encoding="utf-8")
        for path in (
            "src/",
            "migrations/",
            "wrangler.jsonc",
            "SECURITY-DEPLOYMENT.md",
            ".github/",
            ".gitignore",
            "*.md",
        ):
            self.assertIn(path, assetsignore)


    def test_admin_launch_check_displays_missing_triggers_and_indexes(self):
        admin = (ROOT / "admin" / "index.html").read_text(encoding="utf-8")
        system_check = admin[admin.index("async function loadSystemCheck()"): ]
        self.assertIn("d.missingTriggers", system_check)
        self.assertIn("d.missingIndexes", system_check)
        self.assertIn("триггер ", system_check)
        self.assertIn("индекс ", system_check)

if __name__ == "__main__":
    unittest.main()
