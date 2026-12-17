# ESTHETIQUE website launch checklist

> **Authentication follow-up, 17 December 2026** — The audit below records the original state at commit `32987cf`. The full production build, lint and 56 automated tests now pass. Use the [account setup guide](./AUTH-SETUP.md) for current setup and the original audit for the wider release plan.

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

## 2. Before collecting public interest

- [ ] **Enforce a waitlist-only release.** Set products to `COMING_SOON`, show the correct label instead of “Sold Out” on the detail page, remove purchase links and block cart, order and payment writes on the server. The current cart and order APIs check stock without consistently enforcing availability.
- [ ] **Test a lead end to end.** Submit the product interest form from a phone, confirm it persists exactly once, then find it in `/admin/leads`, change status and save notes. Add duplicate handling, spam protection, rate limits, a clear contact purpose and a retention process for email and phone data. Archive products with leads because the schema currently cascades deletion.
- [ ] **Fix both newsletter forms.** `components/home/NewsletterSection.tsx:18` and `components/layout/Footer.tsx:57` simulate success with timers. Save real subscriptions with feedback and an unsubscribe process, or hide these forms. The product-interest form is a separate implementation.
- [ ] **Publish real catalogue content.** Use approved photographs, prices, descriptions, fit and fabric details. Align DK and ESTHETIQUE names. Remove placeholder products and mock leaderboard entries on empty/error responses. Verify testimonials, fabric claims and environmental claims before publishing.
- [ ] **Publish visitor information.** The footer's `/privacy` and `/terms` have no routes. Add working contact details and real social links. Make policies reachable on mobile too, where the desktop footer is hidden. Add shipping, cancellation, return, refund and exchange terms before sales.
- [ ] **Handle catalogue failures.** The listing treats failed requests as empty stock and the detail page can render blank. Add visible retry states, a useful missing-product page and pagination when the catalogue exceeds the API default of 20 items. Use consistent validation for product creation and edits.
- [ ] **Verify media and privacy.** Production uploads need `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME` and optionally `S3_ENDPOINT`. Test the real storage policy and image host. Restrict product uploads to admins, validate actual file contents and separate private growth photos from the public-read path in `services/storage/s3.ts`.
- [ ] **Finish search and sharing basics.** Replace the inherited homepage canonical on product URLs, add page titles, descriptions, a sitemap and appropriate indexing rules. Supply or remove the missing `og-image.jpg`, `apple-touch-icon.png` and `manifest.json` referenced by `app/layout.tsx`.
- [ ] **Run device and release checks.** Check touch navigation, form labels, keyboard focus, contrast, reduced motion, WebGL fallback, mobile loading and scrolling on real devices. Test the 3D scene on a slower phone. Verify HTTPS, error alerts, backups, restoration and rollback. Keep personal data out of logs.

**Waitlist passes when** a visitor can browse, read the privacy information and submit interest on desktop and mobile, an admin can follow up, and purchasing is disabled even through the API.

## 3. Before the first paid order

- [ ] **Capture the garment being sold.** The current product, cart and order item models have no size or variant. Add a size chart, SKU, size and colour as applicable, per-variant stock and the selected variant on the order. For a genuinely one-size launch, clearly publish the measurements.
- [ ] **Fix Buy Now.** `app/(shop)/products/[slug]/page.tsx` links straight to checkout without adding the selected item or quantity. Test with an empty cart and another product already in the cart.
- [ ] **Persist cart edits.** The header loads the server cart, but `CartItem.tsx` and `CartDrawer.tsx` change only Zustand. The drawer also discards its refresh response. Use the server-backed mutations in `hooks/useCart.ts`. Confirm quantity changes and removals survive refresh and match checkout.
- [ ] **Calculate one final total on the server.** The cart and checkout add 18% while `app/api/orders/route.ts` saves only merchandise and `app/api/payment/route.ts` charges that amount. A ₹1,000 basket displays ₹1,180 and requests ₹1,000. Confirm the actual tax and shipping policy, use integer paise or decimal money, and persist a breakdown for checkout, receipts and refunds.
- [ ] **Make stock changes safe.** Validate cumulative cart quantities, availability and stock per variant. Use a conditional stock update inside the order transaction and prevent duplicate submissions. Test two customers ordering the last unit at the same time.
- [ ] **Recover unpaid orders.** Order creation decrements stock and empties the cart before payment starts. Add reservation expiry, release stock exactly once on failure or expiry and allow customers to resume a pending payment. Handle a closed payment window, failed script load and lost network connection.
- [ ] **Correct Razorpay verification.** Store provider order and payment IDs separately. Verify against the stored provider order ID, match amount and currency, confirm capture, and prevent repeated callbacks from changing a fulfilled or cancelled order. Add signed webhook handling and reconciliation for customers who close the tab. Follow [Razorpay's integration steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
- [ ] **Configure and exercise test mode.** The active route expects `RAZORPAY_KEY` and `RAZORPAY_SECRET`. The separate helper uses different names. Standardize them and configure a separate webhook secret. Verify success, decline, dismissal, delayed confirmation, duplicate events, retry and refund before enabling live keys.
- [ ] **Give staff a fulfilment process.** Admin currently covers products and leads. Provide a paid-order queue or a tested external workflow for pack, dispatch, tracking, delivery, cancellation, exchange, refund and restock. Validate shipping destinations, phone, postcode and all address lines. Shiprocket code exists separately from active order routes.
- [ ] **Send order communications.** Connect confirmations, receipts, dispatch updates and refund notices to a verified sender or a documented manual workflow. Ensure customers have an order reference and support channel. The SendGrid helper is not called by checkout.
- [ ] **Automate checkout regression tests.** Cover cart edits, order totals, stale prices, competing buyers, user isolation, payment recovery and fulfilment against a disposable database and payment test mode. Rehearse an order through to a refund and reconcile the gateway, inventory and order records.

**Paid launch passes when** the product, size, quantity and total match across the cart, gateway, order record, receipt and dispatch process, and a failed or repeated payment never loses inventory or creates duplicate fulfilment.

## 4. Before advertising the plant and QR experience

- [ ] **Resolve public scanning.** Middleware protects both `/scan` and `/api/plant`, while the page, route and tests expect a limited public QR view. Permit the intended read only, keep owner data private and require sign-in for claims and edits. Test from a printed code on a signed-out phone.
- [ ] **Track issued tins.** The registration route checks format and uniqueness but has no issued-code registry. Link codes to actual tins, products and seed types, allow one claim per code and prepare a support process for damaged or already claimed codes.
- [ ] **Deliver reminders.** The API saves times and the UI promises a notification. Add a scheduled sender with timezone handling, cancellation, retries and delivery tracking, or describe reminders as in-app only.
- [ ] **Make rewards consistent.** The homepage advertises 50 points for sprouting and 200 for maturity. `lib/plant-progress.ts` awards 10 and 50. Use one set of rules for display and calculation, and guard against duplicate reward events.
- [ ] **Correct the impact counters.** The homepage calls a signed-in personal endpoint and labels all orders as shipped. The dashboard hardcodes community totals and applies a fixed CO₂ multiplier. Use verified aggregates, separate personal and community figures, and explain or remove unsupported estimates.

**Plant launch passes when** a real tin can be scanned and claimed once, private logs stay private, a reminder actually arrives, and displayed points and impact agree with stored events.
