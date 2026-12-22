# Waitlist release guide

The release branch is for local verification. It does not deploy, change the shared database, enable payments or rotate credentials. The public catalogue in a production build defaults to empty. The GitHub workflow has read-only repository permissions and uses temporary fixtures.

## Reproduce the checks

Use Node 24.18.0, Bun 1.3.14 and a development Clerk configuration as described in [account setup](./AUTH-SETUP.md). Use an isolated development database. Browser tests require Python Playwright and Edge or Chromium as described in the [README](./README.md).

```powershell
bun install --frozen-lockfile
bun audit --audit-level=high
bun run lint
bun run typecheck
bun run test --maxWorkers=3
bun run build
bun run test:storefront
```

By default the tests use temporary in-memory databases. The browser harness starts a local production build at port 3060, publishes only fixture slugs, and checks the sitemap, public product API, private lead access, checkout restrictions, health endpoint, headers, responsive layouts, accessibility and repeat submissions. It uses synthetic visitor details. No real orders or payment requests are necessary.

### PostgreSQL rehearsal

For multi-connection checks use a disposable PostgreSQL 17 cluster on 127.0.0.1. Set `TEST_PG_PORT` and `TEST_PG_PASSWORD` for its local postgres role in the test shell only. Run `bun run test:migrations` followed by `bun run test --maxWorkers=3`. The harness creates random databases on loopback and drops only those databases. It ignores the app connection string. The CI job supplies a fresh PostgreSQL service. Migration verification runs deploy, status and schema diff. The integration suite exercises concurrent last-unit reservations, claims and rate limits. A separate PGlite test restores a legacy snapshot before upgrading it.

A clean schema comparison proves the checked-in history can reproduce the current schema. The shared Neon instance has separate history. Before any future change, back up the existing database, restore into a private copy and compare the copy with the target schema. Review migration records, indexes, existing accounts, passwords, orders and leads. Prepare a reviewed, non-destructive reconciliation for the copy. Do not reset the shared database, apply the entire history blindly, or mark unmatched migrations as applied. Rehearse restoration and measure recovery time before scheduling a cutover.

## Hosted launch gates

1. Confirm the deployment project, HTTPS domain and authorized administrators. Keep branch previews private. Set `RELEASE_TARGET` to `staging` or `production`, and set `NEXT_PUBLIC_APP_URL` to the exact HTTPS origin without a trailing slash. Run `bun run release:check` in the target environment before building. This checks configuration shape only. A failure with local development settings is expected.
2. Use a dedicated database with TLS and the reviewed schema. Keep test data and the demo seeder out of hosted environments. Configure the host's backup schedule and retention, perform a restore and verify record counts. Keep the previous app revision, settings and migration history.
3. Configure the existing Clerk application for the approved domain, callbacks, real email verification and separate signing credentials. Register the HTTPS endpoint `/api/webhooks/clerk` for user creation, updates and deletion. Verify delivery, account recovery, sign-out, provider sign-in and admin access. Coordinate rotation of exposed development secrets across services before going live.
4. Keep `NEXT_PUBLIC_STOREFRONT_MODE=waitlist` and `TIN_REGISTRY_ENABLED=false`. Omit payment credentials. Supply approved product slugs, actual photography, descriptions, pricing, support email and privacy terms. Set the exact bucket, region and optional S3 endpoint before building if using uploads. Check public images and permissions. Rebuild after changing public environment values.
5. Configure the reverse proxy to discard incoming copies of the chosen IP header, set that header to a single verified client IP and prevent direct access to the origin. Set `TRUSTED_CLIENT_IP_HEADER` to its name. Set a separate random `RATE_LIMIT_SECRET` of at least 32 characters. Hosted waitlist writes share PostgreSQL counters across processes. The seventh attempt in a minute returns 429. Missing client attribution or database failure returns 503. Expired counters are removed as new visitors arrive. Set request size and rate limits at ingress too.
6. Verify `/api/health` returns 200 and `{"ready":true}`. Monitor it over HTTPS with an external check. Alert on persistent failures, rising 5xx or 429 responses, database saturation and failed Clerk deliveries. Avoid collecting contact details, QR codes, session tokens or raw request bodies in logs.
7. From a real phone, verify keyboard navigation, zoom, VoiceOver or TalkBack, consent and error recovery. Submit an approved test entry, repeat it, verify a single admin record, save follow-up notes and remove the test entry. Confirm unrelated products stay private. Verify the checkout redirect and blocked payment API again.
8. If readiness or the form fails after launch, pause traffic, revert to the last verified application revision and matching configuration, then repeat the health and form checks. Preserve leads received since the backup. Restore into a separate database for investigation before any database cutover.

Paid orders and physical tins have independent approval and test plans in [checkout testing](./CHECKOUT-TESTING.md) and [tin garden](./TIN-GARDEN.md).
