# ESTHETIQUE customer accounts

Clerk owns authentication, password resets, verification and social sign-in. PostgreSQL owns each customer's shop ID, display name, delivery profile, permissions, cart, orders and plants. A verified Clerk ID connects them. No new customer password is written to PostgreSQL.

## 1. Configure a development instance

1. In the [Clerk Dashboard](https://dashboard.clerk.com/), choose the development instance for this store. If real users already exist, keep the same Clerk instance for that environment.
2. Enable email, passwords, email verification at sign-up and email-based account recovery. Allow first and last names if you want them collected by Clerk. The onboarding page can collect them after authentication.
3. Enable Google and Apple under social connections if you want those options. Configure each provider's credentials and return address as shown by Clerk. Disabled providers do not appear on the sign-in form. Test each enabled connection individually.
4. The app hosts sign-in at `/login` and registration at `/register`. The embedded Clerk forms handle verification, recovery and social redirects. `/callback` is the shop's post-authentication destination. It is not the OAuth provider callback or the webhook URL.

## 2. Set environment variables

From the repository root in PowerShell, create the local file only if one doesn't already exist.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Use `.env` so both Next.js and the Prisma CLI can read the settings. Keep it out of Git. Restart the server after changes.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` in development, the HTTPS storefront origin in production |
| `DATABASE_URL` | PostgreSQL connection URL for the intended environment |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key from that environment |
| `CLERK_SECRET_KEY` | Matching Clerk secret key, server only |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Signing secret from the specific webhook endpoint, server only |

The first login can create a profile without a webhook. Configure the webhook before release to handle changes from outside the store, including account deletions. The old shop JWT secret is no longer used for web authentication.

## 3. Prepare PostgreSQL and run

For an **empty development database** or a database already managed by this project's Prisma migrations, check the selected database before applying migrations.

```powershell
bun install --frozen-lockfile
bunx prisma migrate status
bunx prisma migrate deploy
bun run generate
bun run dev
```

A new database will show pending migrations until deployment. The two new migrations add the missing customer fields and reconcile the existing catalogue and lead schema. A fresh database needs both for the dashboard and order queries.

For an **existing customer database**, first back it up and rehearse on a copy. Compare its existing columns, uniqueness constraints, enum definitions and migration history. If it was created with `db push` and has no migration history, follow [Prisma's baselining guide](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining) before deploying. Resolve duplicate Clerk IDs or conflicting emails before cutover. Do not reset a populated database or run `bun run db:seed` on it. The demo seed clears existing records.

## 4. Connect signed webhooks

For local development, run `bun run webhooks:dev` from the project root. On first use this creates a stable private relay token in the Git-ignored `.clerk/` directory. With the signing secret blank, the command prints the private relay URL and exits.

1. In the development instance in [Clerk Dashboard](https://dashboard.clerk.com/), go to Webhooks and add the **exact printed URL**. Select `user.created`, `user.updated` and `user.deleted`.
2. Copy this endpoint's signing secret into `CLERK_WEBHOOK_SIGNING_SECRET` in the local `.env` file. Keep both the URL and secret private.
3. Restart `bun run dev` and keep `bun run webhooks:dev` running in a second terminal. The [Clerk CLI](https://clerk.com/docs/cli) forwards deliveries to `http://localhost:3000/api/webhooks/clerk`. Check delivery status in Clerk. Stop the relay with Ctrl+C when finished.

For a deployed environment register the site's own HTTPS URL ending in `/api/webhooks/clerk` and configure its separate signing secret. Never expose the signing secret to the browser.

Send a test with an actual development account. Check that the delivery succeeds and the record appears in PostgreSQL. Create and update notifications fetch the current Clerk user, so events for nonexistent sample IDs do not create customers. Deletion marks the local record disabled and retains its order history. An account with a reused email needs review before link or reuse. See [Clerk's synchronization guide](https://clerk.com/docs/guides/development/webhooks/syncing).

## 5. Preserve existing accounts and set up an administrator

- Customers whose `clerkUserId` already matches keep their existing shop ID, order history and role. Old shop cookies are ignored. Existing customers must sign in with Clerk again.
- Before cutover, review rows where `clerkUserId` is null, especially staff accounts. An old local password alone cannot sign in to Clerk. For a local-only customer, establish their verified Clerk account and independently confirm ownership of the old record. If necessary, use a controlled migration or Clerk's invitation and recovery flow.
- The store refuses automatic email matches. For an existing customer, follow the review below. Old password hashes are retained for migration only.
- To create the first admin, sign up normally and complete onboarding. Open `bunx prisma studio` locally, verify your own record against the Clerk ID, and set only that account's role to `ADMIN`. Refresh and open [Customers](http://localhost:3000/admin/customers). The list shows non-admin accounts, sign-in date, onboarding status and order and plant counts.

### Link a customer after an ownership check

Run this from a trusted terminal with the intended database and matching Clerk instance configured. Read the original shop User ID from Prisma Studio and the Clerk user ID from the Dashboard. Replace both placeholders. The first command only previews eligibility.

```powershell
bun run customer:link SHOP_USER_ID CLERK_USER_ID
```

Independently confirm control of the original record through an established customer support channel, for example a previously verified contact on file. A verified email match alone is insufficient. Never request a password or verification code. If ownership is uncertain, stop. Once verified, record the review privately and run

```powershell
bun run customer:link SHOP_USER_ID CLERK_USER_ID --confirm-ownership
```

This checks the current verified primary email and both IDs again, refuses disabled, locked, banned, ambiguous, already linked and admin accounts, and writes the Clerk ID on the original customer. The shop ID, legacy hash, delivery details and related records stay intact. Have the customer sign in again and confirm the correct history. Never use this command to transfer staff access.

## 6. Verify before launch

- [ ] Sign up at [Register](http://localhost:3000/register) with a fresh email. Verify the code. Check for one User row with the Clerk ID, verified email, USER role and an empty password field.
- [ ] Save delivery details. Sign out and sign back in at [Login](http://localhost:3000/login). Confirm the original record and cart are restored and onboarding is skipped.
- [ ] Visit `/dashboard/profile` while signed out. After signing in, confirm you return there. During the waitlist, `/checkout` and `/cart` redirect to the collection for all visitors.
- [ ] Test incorrect passwords, the forgotten-password flow, a cancelled social login, and each enabled social provider. Check that signing out blocks the dashboard and that ordinary users cannot open admin customer records.
- [ ] Change the verified email of a development user, check the webhook and confirm the same shop ID is retained. Remove a disposable Clerk account and check that its shop record is disabled.
- [ ] Run `bun run test`, `bun run lint` and `bun run build`. The automated customer tests apply the SQL migrations to temporary PGlite PostgreSQL and simulate Clerk identities. They never use the configured customer database.

Use separate live Clerk keys and a live webhook endpoint for production. Set public variables before the production build. Recheck production domain and provider settings before accepting customers.
