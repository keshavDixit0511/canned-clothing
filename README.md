# ESTHETIQUE

Start with the [Clerk and PostgreSQL setup guide](./AUTH-SETUP.md). It covers environment variables, migrations, account linking, administrator access and sign-in testing.

## Development

Use Bun with the checked-in lockfile. Configure the development environment and database using the guide above before starting the server.

```powershell
bun install --frozen-lockfile
bun run dev
```

Open [the storefront](http://localhost:3000), [sign in](http://localhost:3000/login) or [create an account](http://localhost:3000/register).

## Verification

```powershell
bun run test
bun run lint
bun run build
```

The production build generates the Prisma Client and completes the full Next.js build. It never runs database migrations or demo seeding.
