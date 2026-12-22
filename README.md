# ESTHETIQUE

Start with the [Clerk and PostgreSQL setup guide](./AUTH-SETUP.md). It covers environment variables, migrations, account linking, administrator access and sign-in testing.

## Development

Use Bun with the checked-in lockfile. Configure the development environment and database using the guide above before starting the server.

```powershell
bun install --frozen-lockfile
bun run dev
```

Open [the storefront](http://localhost:3000), [sign in](http://localhost:3000/login) or [create an account](http://localhost:3000/register).

## Phase 3 checkout testing

Run `bun run checkout:dev` with Clerk development keys in `.env` to start a temporary store at [localhost:3056](http://localhost:3056/products/forest-tee). It uses an in-memory PostgreSQL database with sample sizes and stock. The normal development command and public build still default to the waitlist. See the [checkout testing and staff guide](./CHECKOUT-TESTING.md) for Razorpay test configuration, limitations, refunds and release checks.

## Phase 4 tin garden

The temporary store includes [a sample tin](http://localhost:3056/scan/local-forest). See the [tin garden guide](./TIN-GARDEN.md) for label printing, claims, in-app reminders, points and support. The registry is off by default on the shared waitlist setup.

## Phase 5 storefront checks

The homepage shows a still illustration by default. Visitors can opt into a six-second spin when reduced motion is off. Catalogue items without usable photos show a labelled packaging illustration. Upload approved photos before launch.

Run these checks after setting up the local Clerk development environment. Use the default waitlist build, Node 24, Python with Playwright and Microsoft Edge. For Playwright Chromium, install the browser with `python -m playwright install chromium` and set `$env:STOREFRONT_BROWSER = "chromium"`.

```powershell
python -m pip install playwright
bun run build
bun run test:storefront
```

The test starts the production build on localhost port 3060 with an in-memory PGlite catalogue. It applies the project migrations only to that database. It checks the public pages at 320, 390, 768 and 1366 pixels, runs axe, tests keyboard access, filters and error recovery, and verifies a repeat submission leaves one waitlist record. Set `$env:STOREFRONT_SCREENSHOTS = "1"` to keep screenshots under `.tmp`. Rebuild after changing the website.

## Product waitlist

During Phase 2 visitors can [browse the collection](http://localhost:3000/products) and join a waitlist without signing in. Stored inventory stays unchanged. The site blocks purchases in the API and redirects cart and checkout to the collection. Keep sales disabled until the [paid order checklist](./DEPLOYMENT-CHECKLIST.md#3-before-the-first-paid-order) is complete.

- Set `WAITLIST_PRODUCT_SLUGS` to a comma-separated list of approved product slugs. Leaving it blank shows all products in development and hides them in a production build. Remove a slug from a populated list to hide that product and retain existing leads. To hide every product, set the list to a reserved non-product value such as `__none__`.
- Set `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_INSTAGRAM_URL` and `NEXT_PUBLIC_YOUTUBE_URL` when approved. Blank fields remain hidden. Use HTTPS for social links. Set `NEXT_PUBLIC_APP_URL` to the public origin before building for a host.
- The public catalogue omits the legacy DK prefix and bundled demo illustrations. Admin product names and original slugs are unchanged. Upload approved product photos through the admin product form.
- Configure `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME` and optionally `S3_ENDPOINT` for hosted product images. Local development can store uploads under `public/uploads`. Never use this path for personal photos.

### Follow-up and opt-out

Open [Admin leads](http://localhost:3000/admin/leads), select **View**, update **Follow-up status** and **Admin notes**, then select **Save lead**. Contact the visitor only about their chosen product. Follow-up is manual. Repeated submissions using the same email and product preserve the original record.

When someone opts out, stop follow-up, verify the request against the contact on file and use **Remove waitlist entry**. This permanently removes that entry and its notes. Review outstanding entries when each launch closes and remove records no longer needed for follow-up. There is no automated purge. Set a review schedule and include backups in the retention policy before launch.

## Phases 6 and 7

The [release guide](./RELEASE.md) covers local checks, PostgreSQL rehearsal, hosted settings, monitoring and rollback. The release workflow runs tests only. Deployment, payments and shared database migrations remain separate decisions.

## Verification

```powershell
bun run test
bun run lint
bun run build
```

The production build generates the Prisma Client and completes the full Next.js build. It never runs database migrations or demo seeding.
