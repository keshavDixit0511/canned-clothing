# ESTHETIQUE · Canned Clothing

**A clothing store where the packaging doubles as a planter.** Each shirt comes in a reusable tin with seeds and a soil pod. After delivery, customers scan a QR code to register their plant, log its growth and earn Green Points.

**Next.js · React · TypeScript · PostgreSQL · Prisma · Clerk · Vitest**

## From checkout to first sprout

1. **Shop** — Filter the catalog, check availability and add a shirt to the cart.
2. **Order** — Sign in, enter shipping details and track orders from the dashboard.
3. **Grow** — Plant the seeds in the tin, scan the QR code and set care reminders.
4. **Track** — Log growth milestones and compare Green Points on the leaderboard.

## How checkout works

The [orders API](./app/api/orders/route.ts) loads the signed-in customer's cart, checks stock and calculates the total using prices from PostgreSQL.

A single Prisma transaction creates the pending order, reduces stock and clears the cart. If any write fails, all three changes roll back. Payment starts separately so customers can retry that step without rebuilding their cart.

## Explore the code

| Area | What to look for |
| --- | --- |
| [Storefront](./app/(shop)) | Product pages, cart and checkout |
| [Plant dashboard](./app/dashboard/plants) | Registered plants and growth tracking |
| [Database schema](./prisma/schema.prisma) | Relationships between customers, orders and plants |
| [Integration tests](./tests/integration) | Product filters, customer accounts, QR scans and reminders |

## Run locally

Install Bun and follow the [Clerk and PostgreSQL setup guide](./AUTH-SETUP.md) to configure a development instance and environment variables. Use an empty development database for these commands.

```sh
git clone https://github.com/keshavDixit0511/canned-clothing.git
cd canned-clothing
```

Once the environment is configured, confirm the database target before applying migrations.

```sh
bun install --frozen-lockfile
bunx prisma migrate status
bunx prisma migrate deploy
bun run generate
bun run dev
```

Open the [storefront](http://localhost:3000), [create an account](http://localhost:3000/register) or [sign in](http://localhost:3000/login).

> **Data safety** — The demo seed clears existing records. Use it only on a disposable development database.

## Verify changes

```sh
bun run test
bun run lint
bun run build
```

The build generates Prisma Client and builds Next.js. Migrations and seeding run separately.

See the [setup guide](./AUTH-SETUP.md) for webhooks, account linking and admin access, and the [deployment checklist](./DEPLOYMENT-CHECKLIST.md) before launch.
