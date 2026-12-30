# Draftspace

A collaborative document editor in development. This milestone provides the database, demo fixtures, tests and a placeholder home page. Editing, sharing, sign-in and access checks are future work.

## Local setup

Use Node.js 24, npm 11 and Docker with Compose. Run these commands from the repository root.

1. Run `npm ci`.
2. Copy `.env.example` to `.env` (PowerShell users can run `Copy-Item .env.example .env`). Replace both occurrences of `replace_with_random_hex` with the same random value. Generate one with `node -p "require('crypto').randomBytes(24).toString('hex')"`. Keep the file private.
3. Run the following commands in order.

```sh
docker compose up -d --wait
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). PostgreSQL listens on loopback port 55432. Stop it with `docker compose down`. The named volume retains data and the original password between starts.

Seeding upserts Maya Chen, Leo Rivera and Sam Patel at `maya@example.test`, `leo@example.test` and `sam@example.test`. These are fixtures for future demonstration authentication only. Account selection will provide no production identity assurance.

After changing the schema, run `npm run db:migrate -- --name describe_change` on the development database and `npm run db:generate`. Commit the migration with the schema.

## Checks

```sh
npm test
npm run typecheck
npx playwright install chromium --only-shell
npm run test:e2e
npm run build
npm start
```

Playwright starts its own development server on port 3100. Stop other Next.js development processes for this project first. The build generates the Prisma client and compiles Next.js.

## Vercel and hosted PostgreSQL

Import the repository as a Next.js project with Node 24 and use `npm run build`. Set DATABASE_URL privately to the hosted PostgreSQL connection string with provider-required TLS. Use a pooled runtime URL where available. Supply DIRECT_URL to the migration job when a separate direct connection is required. Prisma CLI and seed prefer DIRECT_URL and fall back to DATABASE_URL.

Run `npm ci` and `npm run db:deploy` in a trusted release job before deploying. Keep preview and production databases separate. Seed only dedicated demo environments after client generation. Never expose database URLs through NEXT_PUBLIC variables.

See [decisions](docs/DECISIONS.md) and the [AI workflow](docs/AI-WORKFLOW.md).
