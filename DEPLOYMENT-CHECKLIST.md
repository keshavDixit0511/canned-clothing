# ESTHETIQUE website launch checklist

> **Authentication follow-up, 17 December 2026** — The audit below records the original state at commit `32987cf`. The Phase 1 build, lint and 56 automated tests passed. The original audit is historical. See [release progress](#6-security-and-release-preparation) for the latest checks. Use the [account setup guide](./AUTH-SETUP.md) for current setup and the original audit for the wider release plan.

### Phase 1 account checks

- [x] Tested Clerk development signup and verification with a simulated inbox, Neon persistence, onboarding, returning login, incorrect password rejection, password reset, logout and admin access controls in a browser.
- [x] Verified one shop profile per Clerk identity, no password stored for new customers, and retention of existing records. Removed the disposable user from both services.
- [x] Tested signed local webhook retries and deletion, invalid signature rejection and the read-only ownership review command. Existing customer links need independent ownership confirmation.
- [x] Registered the development relay in Clerk. A dashboard `user.updated` example reached the compiled site with HTTP 204. An unsigned request returned HTTP 400. Run `bun run webhooks:dev` alongside the app to receive future local deliveries.
- [ ] Register a separate production endpoint and verify delivery before launch.
- [ ] Complete Google and Apple sign-in with owner-controlled accounts. Only the initial provider redirects were checked. Verify email delivery to a real inbox.
- [ ] Coordinate rotation of shared credentials, configure separate production credentials and verify admin ownership. Keep destructive demo seeding away from the existing database.

Reviewed 17 December 2026 at commit `32987cf`. Scope includes the Next.js website, 22 page routes, 22 API route files, database schema and migrations, configuration, tests and connected service code. The separate mobile project is outside this assessment.

**Hold paid sales.** The shortest useful launch is a catalogue where visitors register interest and an administrator follows up. Product availability, a product-specific interest form, lead status and notes already exist. Do not enable payment collection until an order can be priced, paid, recovered and fulfilled reliably.

## Effort for one experienced full-time developer

| Milestone | Work included | Additional working days | Total from today |
| --- | --- | ---: | ---: |
| Private staging | Build, dependencies, authentication, database and configuration | 3–5 | 3–5 days |
| Public waitlist | Catalogue, lead capture, content, privacy and release checks | 2–4 | 5–9 days |
| Paid store | Variants, cart and pricing (4–6), inventory and payment (5–8), fulfilment and support (3–5), release testing (3–5) | 15–24 | 20–33 days |
| Full plant experience | Issued QR codes, claims, reminders, scoring, impact and testing | 4–7 | 24–40 days |

These are planning ranges. They assume a small catalogue, one INR payment provider, a simple shipping process with manual fulfilment acceptable, existing designs, and timely access to services, approved copy and photography. Provider approval, content production, a separate mobile app and custom courier automation are outside the estimates. Move the QR work before paid launch if the first tins or marketing promise it.

## Evidence from this checkout

| Check | Result |
| --- | --- |
| `bun run build` | Compile stage passed. The script stops at Next.js experimental compile mode. Next reported that generation was still required. |
| Standard `next build` | Failed at `app/(auth)/login/page.tsx:113` on Clerk's missing `setActive`. |
| `tsc --noEmit --incremental false` | 22 errors across 6 files. 15 are in onboarding, 6 in auth and layout, 1 in the middleware test. |
| `bun run lint` | 2 errors in `CartDrawer.tsx:77` and `Toast.tsx:167`. 2 unused-import warnings in the plant register and reminder routes. |
| `bun run test` | 24 of 27 passed. The two middleware tests import a missing named export. The reminder test uses 27 March 2026, which now fails date validation before it reaches the ownership check. |
| Prisma | Schema validation passed. The three migration files do not produce the current schema. No database was migrated or seeded. |
| Local browser | Running the compile output returned HTTP 500 on home, products, login and the products API. Server logs identify the missing Clerk publishable key. A placeholder cannot complete Clerk initialization. |
| `bun audit --audit-level=high` | 10 critical and 88 high findings across the dependency tree, including development tools and repeated advisories. These numbers do not establish production exposure. |

No live hosting configuration, real authentication, database persistence, payments, uploads, email or shipping service was verified. Browser rendering and mobile usability remain unverified. The tests mock important dependencies. The TypeScript and lint configurations also exclude several legacy directories.

## 1. Before private staging

- [ ] **Run a complete build.** Replace compile-only mode in `scripts/build.ts` with a full production build after Prisma generation. Pin the Bun and Node versions, install from the frozen lockfile and run type checks, lint, tests and build in CI. Confirm the built server starts from a clean checkout.
- [ ] **Update dependencies.** Prioritize Next.js 16.1.6 and its related packages, review the remaining high and critical findings, remove unused packages and rerun the audit. Record which advisories apply to the actual deployment. See the [Next.js image advisory](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4) and [App Router advisory](https://github.com/vercel/next.js/security/advisories/GHSA-v7pf-f7p7-pj9g).
- [ ] **Repair sign-in and registration.** Both submit handlers return early when `setActive` is absent. Migrate the hooks, email verification and provider redirects using [Clerk's migration guide](https://clerk.com/articles/from-setactive-to-finalize-migrating-custom-auth-flows-to-clerk-core-3). Await `auth()` at `app/api/auth/clerk-sync/route.ts:52`. Narrow the profile response before reading it in `app/onboarding/page.tsx`.
- [ ] **Make account ownership unambiguous.** The local login and registration routes can update an existing Clerk password after matching an email. Remove that behavior. Pick one authority for credentials, verify ownership before linking identities, and test account recovery, session expiry, sign-out and role changes. Keep admin checks on sensitive reads and writes. Review `middleware.ts`, `lib/auth.ts` and `app/api/auth/` together.
- [ ] **Reconcile PostgreSQL migrations.** Add the missing User identity, profile and onboarding fields, unique Clerk ID, product availability, lead enums, `ProductInterestLead` and indexes. Check any existing database for drift before applying migrations. Test both an empty database and an upgrade on a backed-up staging copy.
- [ ] **Keep demo seeding away from production.** `prisma/seed.ts:137–154,417–435` deletes existing records and creates demo accounts with a shared password, including an admin. Use a separate one-time admin setup and a non-destructive catalogue import. Check for demo accounts if the script was ever used on a shared database.
- [ ] **Document configuration.** Add a secret-free example and startup validation. The active paths use `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` and, while local tokens remain, `JWT_SECRET`. Configure separate staging and production domains, callback URLs and credentials. The local checkout provides no evidence of what is set on a host.
- [ ] **Fix the failing checks.** Test the actual asynchronous middleware export, use a controlled clock or a relative future reminder time, fix the two effect errors and clear the warnings. Review the excluded legacy modules before reusing them.

**Staging passes when** a clean install, migration and full build succeed, anonymous visitors can open the storefront, an admin can sign in and an ordinary customer cannot access admin data.

## 2. Public product waitlist

The waitlist is implemented locally. See the [operator guide](./README.md#product-waitlist) for configuration, follow-up and removal. No shared catalogue or lead migration is needed for these changes.

- [x] Show products as coming soon without changing stored stock. Redirect cart and checkout. Reject all cart, order and payment mutations.
- [x] Collect product-specific consent. Normalize email and phone input, limit repeat attempts and protect existing contact details and notes on resubmission.
- [x] Test the visitor flow in desktop and phone-sized Edge windows against a disposable database. Submit twice and confirm one entry. Exercise admin access checks, status changes, notes and removal at the API layer.
- [x] Hide simulated newsletters, placeholder products, mock leaderboard entries and unverified testimonials on the homepage.
- [x] Add missing-product and retry states, pagination, shared product validation, page metadata, sitemap, robots file and mobile privacy and terms links.
- [x] Restrict public uploads to administrators. Validate JPG, PNG and WebP data and re-encode before storage. The public endpoint is for product photos only.
- [ ] Approve the launch products, descriptions, seed types, fabric claims, sizes, prices and photography. The existing catalogue is demo content. Add real photos and set the public product list.
- [ ] Configure the support address, review consent and visitor policies, choose a retention schedule and verify a removal request. Social links are optional and stay hidden until provided.
- [ ] Check the full admin workflow in a signed-in staging browser. Confirm the authorized operator can view a submission and save a status and notes.
- [ ] Verify production image delivery, host restrictions and storage permissions. Keep private growth photos off the public product upload path.
- [ ] Verify the reverse proxy overwrites incoming forwarding headers. Add a shared rate limit at the edge for multi-instance hosting. The current in-memory limit applies separately to each server process.
- [ ] Check touch, keyboard navigation, contrast, reduced motion and WebGL fallback on physical phones. Confirm HTTPS, monitoring, backups, restoration and rollback on the chosen host.

**Waitlist launch criteria** include a working contact channel, approved product information, admin follow-up and disabled purchasing through both the website and API.

## 3. Before the first paid order

The default build remains waitlist-only. The new checkout is restricted to a separate Razorpay test store. See the [test store and fulfilment guide](./CHECKOUT-TESTING.md). The original effort estimates above predate this work.

- [x] Store SKU, size, colour, measurements and inventory per variant. Snapshot purchased items, quantity and price on orders.
- [x] Persist customer-scoped cart edits with revision checks. Buy Now uses a separate selection and preserves the cart.
- [x] Reprice on the server in integer paise. Test pricing adds 18% with free delivery. Reject stale quotes, duplicate reservations and insufficient stock.
- [x] Reserve inventory for 15 minutes. Reopen unpaid orders, release failed or expired reservations once and hold late captures for review.
- [x] Verify callbacks and signed webhooks, reconcile against the gateway and guard against duplicate fulfilment. Automated tests use simulated gateway responses.
- [x] Add a protected queue for packing, dispatch, tracking, delivery, refund review and inspected returns. Document manual customer notices and exchanges.
- [x] Run disposable database tests including legacy order history, direct checkout, edits, totals, isolated users, last-unit contention, payment retry, failure, refund and delivery.
- [ ] Confirm real garment measurements, pricing, tax, carrier serviceability, delivery charges, return policy, support address and customer notices.
- [ ] Rehearse migration and simultaneous last-unit purchases on a disposable multi-connection PostgreSQL instance. The in-memory tests queue both requests through one database connection. Resolve the shared database's migration drift before proposing any changes there.
- [ ] Use a separate Clerk development and Razorpay test setup to exercise authenticated browser checkout, decline, dismissal, delayed capture, duplicate events, connectivity loss, expiry, refund and exchange. Verify actual webhook delivery and scheduler monitoring.
- [ ] Rehearse dispatch, delivery and a physical return with staff. Record stock, payment and receipt reconciliation.
- [ ] Plan and review live-mode code, credential rotation, production webhook and hosting configuration separately. This checkout explicitly rejects live keys.

**Paid launch passes when** the product, size, quantity and total match across the cart, gateway, order record, receipt and dispatch process, and a failed or repeated payment never loses inventory or creates duplicate fulfilment.

## 4. Before advertising the plant and QR experience

See the [tin garden guide](./TIN-GARDEN.md) for setup and support. The registry is enabled in the disposable preview only.

- [x] Limit signed-out scanning to the product, seed and public stage. Require an owner session for journals, reminders and updates.
- [x] Issue, print, replace or revoke labels by serial. Bind the product and seed at issue time and allow one claim per active code.
- [x] Display in-app watering reminders in local time. Support cancellation and dismissal. Show due reminders in the garden and dashboard.
- [x] Use shared point rules and transaction guards for claims, daily duplicate entries and stage updates. Remove unsupported XP and CO₂ values and sample rankings.
- [x] Separate personal and community counts. Exclude disabled or unlinked accounts from community reporting and filter shipments by status.
- [x] Decode a generated QR image and check phone-width and desktop previews, login return path, invalid labels and claimed labels. Verify the owner reminder UI with simulated data.
- [ ] Review migration history and rehearse concurrent claims on a disposable multi-connection PostgreSQL database. Configure the intended HTTPS origin, support address, access-log redaction and authorized staff.
- [ ] Test an actual printed label from a signed-out physical phone through Clerk login, claim, a second account, an in-app reminder and staff support before printing a batch.

**Plant launch passes when** a real tin can be scanned and claimed once, private logs stay private, an in-app reminder appears when due, and displayed points and impact agree with stored events.

## 5. Storefront, mobile UX and accessibility

The public store remains in waitlist mode. Run the [browser checks](./README.md#phase-5-storefront-checks) against a production build with the isolated test catalogue.

- [x] Update navigation, homepage, collection, product gallery and waitlist. Show a labelled tin illustration when product photography is unavailable.
- [x] Add keyboard skip navigation, visible focus, accessible search and filters, touch-friendly controls, field errors and confirmation focus. Respect reduced motion and fall back to a still illustration without WebGL.
- [x] Check the home, collection and product pages in Edge at 320, 390, 768 and 1366 CSS pixels. Run automated axe checks on those pages, form errors and confirmation, privacy and terms.
- [x] Verify filtering, sorting, recovery from a failed submission and one record for repeat submissions using disposable PostgreSQL. The production build, lint and 79 unit and integration tests passed locally.
- [ ] Test on physical iOS and Android phones with the keyboard open and in landscape. Check VoiceOver and TalkBack navigation, focus, radio choices, consent, errors and success announcements.
- [ ] Review the final imagery, copy, prices and support details. Recheck image loading and page speed on the deployment host. Keep the production release checks above open until verified.

## 6. Security and release preparation

- [x] Update dependencies and lockfile, remove unused packages, pin Node and Bun, check the release with Bun audit and add a read-only GitHub verification workflow.
- [x] Gate hosted configuration at build and startup. Add HTTP headers, specific image hosts, a shared PostgreSQL waitlist limit and a schema readiness endpoint.
- [x] Restrict destructive seeding to explicitly opted-in local demo databases. Test all eight migrations and confirm zero schema difference on fresh PostgreSQL 17.
- [x] Rehearse restoration of an isolated legacy snapshot. Exercise multi-connection order, QR and rate-limit checks.
- [ ] Reconcile shared database history on a separate restored copy with owner approval. Coordinate credential rotation. Configure hosting, production identity, ingress, alerts and backups before a public launch.

## 7. Local release candidate

- [x] Keep public checkout off. Require a product allowlist for the production build. Keep demo data and credentials out of the release environment.
- [x] Verify a fresh install from the staged tree, lint, TypeScript, the production build, 92 automated tests and browser checks at four widths. The CI browser checks use synthetic keys and block external requests.
- [x] Document local checks, deployment gates, monitoring and rollback in the [release guide](./RELEASE.md).
- [ ] Complete real device, provider and operator tests with approved catalogue and support details. Public deployment, DNS and production migrations are outside the authorized local release.
