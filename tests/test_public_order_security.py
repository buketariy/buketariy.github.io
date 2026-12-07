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


    def test_order_status_transitions_are_forward_only_and_cancel_before_work(self):
        status_route = WORKER[WORKER.index("const statusMatch=url.pathname.match"):]
        self.assertIn('new:["accepted","cancelled"]', status_route)
        self.assertIn('accepted:["in_progress","cancelled"]', status_route)
        self.assertIn('in_progress:["completed"]', status_route)
        self.assertIn('completed:[],cancelled:[]', status_route)
        self.assertIn("Недопустимый переход статуса", status_route)

    def test_admin_status_dropdown_only_shows_server_allowed_transitions(self):
        admin = (ROOT / "admin" / "index.html").read_text(encoding="utf-8")
        self.assertIn('filter(([k])=>k===o.status||({new:["accepted","cancelled"],accepted:["in_progress","cancelled"],in_progress:["completed"],completed:[],cancelled:[]}[o.status]||[]).includes(k))', admin)


    def test_repeating_current_order_status_is_idempotent(self):
        status_route = WORKER[WORKER.index("const statusMatch=url.pathname.match"):]
        same_status = 'if(body.status===order.status)return json({ok:true,updated:false});'
        self.assertIn(same_status, status_route)
        self.assertLess(
            status_route.index(same_status),
            status_route.index('INSERT INTO order_events (order_id,event_type,description,actor_role,actor_employee_id,actor_name) VALUES (?\'status_changed\''),
        )

    def test_order_composition_and_price_changes_are_audited(self):
        self.assertIn('"item_added"', WORKER)
        self.assertIn('"price_confirmed"', WORKER)
        self.assertIn('"comment_reviewed"', WORKER)
        self.assertIn('"status_changed"', WORKER)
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

if __name__ == "__main__":
    unittest.main()
