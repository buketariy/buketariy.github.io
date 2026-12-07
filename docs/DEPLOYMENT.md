# Deployment, D1 migrations, and recovery

This project uses the Cloudflare Worker `buketariy-site` and the D1 database `buketariy-orders`.

## Before touching production D1

1. Confirm that Wrangler is authenticated to the intended Cloudflare account.
2. Export a full backup:
   ```bash
   npx wrangler d1 export buketariy-orders --remote --output=./backup-before-change.sql
   ```
3. Inspect which migrations Cloudflare considers unapplied:
   ```bash
   npx wrangler d1 migrations list buketariy-orders --remote
   ```
4. Do not apply a migration if its schema changes are already present but the migration ledger does not record it. This repository's migration history starts at `0002`; the original base schema was created outside the checked-in migration sequence. Inspect the live schema and `d1_migrations` before reconciling any mismatch.
5. Once the unapplied list is understood and the backup is verified, apply the pending migrations:
   ```bash
   npx wrangler d1 migrations apply buketariy-orders --remote
   ```

Cloudflare documents that the migration command applies unapplied files in sequence and captures a backup after applying. Always inspect the pending list first.

## Current checked-in migrations

- `0002_add_order_description.sql`
- `0003_add_recipient_phone.sql`
- `0004_analytics_inventory.sql`
- `0005_atomic_inventory_movements.sql`
- `0006_custom_comment_items.sql`
- `0007_inventory_movement_audit.sql`
- `0008_order_event_actor.sql`
- `0009_cash_transactions.sql`
- `0010_public_order_rate_limits.sql`

The cashflow screen requires `cash_transactions`, created by migration `0009`. The admin launch check reports whether this table exists.

## Secrets required by the Worker

Set these with Wrangler; do not commit their values:

```bash
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put ADMIN_SESSION_SECRET
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npx wrangler secret put TURNSTILE_SECRET_KEY
```

The launch check verifies that these bindings are present. The public order endpoint refuses submissions until Turnstile is configured. If a real bot token has ever appeared in a commit, issue, screenshot, or public message, revoke it with `/revoke` in `@BotFather` first, then set the replacement as `TELEGRAM_BOT_TOKEN`. Do not assume deleting the value from the latest file removes it from Git history. It cannot verify that the Telegram bot can actually deliver a message; place a test order after configuration.

## Backup and recovery

Export a full SQL backup before schema changes and on a regular schedule:

```bash
npx wrangler d1 export buketariy-orders --remote --output=./backups/buketariy-$(date +%F).sql
```

To restore an export, prefer importing it into a new/empty D1 database and validating the result before switching the Worker binding:

```bash
npx wrangler d1 execute <new-database-name> --remote --file=./backup.sql
```

Do not run a full export against a live database with existing tables without a deliberate restore plan; duplicate schema/data can cause conflicts. For point-in-time recovery, D1 Time Travel is always enabled on supported production databases. Retention is 7 days on the Workers Free plan and 30 days on paid plans. Restore is destructive: it overwrites the live database, so verify the target timestamp and export a separate SQL backup first. Use D1 Time Travel and select a known-good timestamp/bookmark:

```bash
npx wrangler d1 time-travel restore buketariy-orders --timestamp=<RFC3339-timestamp>
```

## Remaining production configuration

- Create a Cloudflare Turnstile widget for the final storefront hostname. Set its public site key in `TURNSTILE_SITE_KEY` in `index.html` and set the private secret with `npx wrangler secret put TURNSTILE_SECRET_KEY`. The Worker verifies each token server-side. The form remains disabled until both the site key and the legal configuration are populated and the customer completes the challenge.
- Apply migration `0010_public_order_rate_limits.sql` after inspecting the remote migration ledger and taking a backup. The Worker limits public order submissions to five per IP per minute using a SHA-256 digest; raw IP addresses are not stored.
- Fill the seller and personal-data-operator fields in the `LEGAL` configuration in `index.html`; review the published legal documents before accepting real customer data.
- Keep `COMPLIANCE_REVIEWED=false` until a qualified review confirms the actual first-storage location for Russian citizens' personal data, the applicable Roskomnadzor operator-notification requirement/status, and the legal basis and disclosures for any cross-border transfer to infrastructure providers or Telegram. Only then may the flag be changed to `true`.
- In Cloudflare, review Bot Fight Mode and enable it if available for the zone; test legitimate customer submissions after activation. The Worker already applies its own five-per-minute limit to the order endpoint. A Cloudflare WAF rate-limit rule can be added as a second layer.
- A custom domain is optional and is not required for the free `workers.dev` address. Do not change DNS or add a paid domain just to satisfy this checklist.
- Restrict membership of the Telegram order chat to staff who need customer contact details and apply a defined retention/deletion schedule.
- Set `MAXLINK` in `index.html` to the real business contact URL in MAX. Until then, the MAX option remains disabled after checkout.
- Replace temporary catalog imagery with approved real bouquet photos and confirm that each image matches the actual product.
- After configuration, run a test order and verify that it appears in the admin panel and that Telegram notification delivery succeeds.
- Test order status changes, price confirmation, inventory deduction, cancellation/return, low-stock rejection, duplicate submission, and the admin panel on mobile Safari.

## Validation

The GitHub Actions workflow `Validate application source` checks Worker module syntax and inline storefront/admin JavaScript syntax. Worker responses include HSTS, nosniff, Referrer-Policy, Permissions-Policy, and a Content-Security-Policy-Report-Only policy; the latter remains report-only because the storefront currently contains inline scripts and styles. Review CSP reports before enforcing it. A successful syntax check is not a substitute for testing against the production D1 database or verifying Cloudflare secrets and integrations.
