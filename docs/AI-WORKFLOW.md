# AI workflow

## Foundation milestone

The assessment brief limited work to project setup. Codex inspected the empty workspace, initialized Git, wrote the scaffold and fixtures, generated the initial migration with Prisma and inspected its SQL. The browser test targets a static heading. No editor, authentication or sharing flows were implemented.

The first install reported four high-severity findings. A coordinated Prisma 8 upgrade and an initial patch version selection were unavailable. Codex checked registry versions, retained the matching Prisma 7 packages and selected compatible overrides. A fresh npm ci reported zero vulnerabilities.

Sandbox network and filesystem restrictions affected npm, Docker, the initial migration and the webpack build. Codex retried those operations with expanded local access. The final checks used Node 24.22.1 and Docker PostgreSQL 17.

| Verification | Observed outcome |
| --- | --- |
| npm ci --no-fund | Passed with install-script warnings |
| docker compose up -d --wait | Healthy |
| npm run db:migrate -- --name init | Created and applied the initial migration |
| npm run db:generate and npm run db:deploy | Client generated, no pending migrations |
| npm run db:seed twice, then psql query | Three distinct expected accounts |
| One-off psql transaction | JSON document root, viewer default, duplicate rejection and grant cascade passed, then rolled back |
| npm test and npm run test:e2e | One Vitest test and one Chromium smoke test passed |
| npm run typecheck and npm run build | Passed after retrying the build outside the sandbox |

No hosted deployment was attempted. Future work should test server-side access decisions using separate demo identities.

## Backend milestone

Codex read the foundation, AGENTS.md and local Next.js route and cookie guides. After checking Git-visible files against local credentials and common credential patterns, it created foundation checkpoint d48b070 and configured origin without pushing.

Codex implemented session, document, import and grant routes and exercised them with Playwright against the local Next.js server and seeded Docker PostgreSQL. Tests checked saved content and grants directly with Prisma and removed test documents. The first run exposed a Prisma module incompatibility with Playwright. Regenerating the client in CommonJS mode fixed loading. A bodyless POST then returned 415 because the server supplied an empty stream. Checking the byte count fixed it. A browser-origin test returned 403 because the internal Next.js URL differed from the incoming host. The handler now compares the origin to the request host and protocol. The suite checks valid and cross-origin writes.

Final checks passed on the local development database.

- npm run db:generate and npm run db:seed succeeded.
- npm test passed three tests, including the existing demo fixture test.
- npm run test:e2e passed five tests including the original Chromium smoke test. The API cases cover cookie tampering, account switching, owner changes, role transitions, denied requests, revocation and file validation.
- npm run typecheck and npm run build passed. Next.js emitted eight dynamic API paths.

No hosted database or deployment was tested.

## Deployment preparation

Codex checked 40 Git-visible files against the local environment values and common credential patterns, checked ignore rules, committed Milestone 2 as d10cdf5e292ee76613d1549867213d02fb8c1211 and pushed main without force. Git ls-remote returned the same SHA. The GitHub connector confirmed the existing repository is public. The Drive connector created the requested assessment folder and confirmed it contained zero items.

The Neon CLI rejected the stored session with invalid_grant. A browser sign-in retry timed out after 60 seconds. The Vercel CLI reported logged out and the Vercel plugin was not connected. No cloud project, migration, seed or deployment was verified at this stage.

Codex expanded credential ignore rules and ran scripts/verify-deployment.mjs against the local Next.js production build at 127.0.0.1:3186 with the local PostgreSQL database. The home page and demo user list returned 200, the three email addresses matched, and a missing session returned 401. Login, authenticated session retrieval, document listing and logout returned 200. Cookie flags and expiry on sign-out passed. These results apply only to the local server.

After the user completed browser authorization, the CLI confirmed Neon Free and Vercel Hobby. Codex created the dedicated draftspace PostgreSQL 17 project in aws-us-east-1, checked the empty public schema, applied the existing migration and ran the seed. A separate pooled connection verified four public tables including migration metadata and exactly the three expected accounts. Codex created and linked a Vercel Next.js project and saved DATABASE_URL and SESSION_SECRET as sensitive production variables through standard input. Vercel requested a separate GitHub app installation for repository access.

The Vercel CLI deployed c63c80e2af4b5ede400c08428086d0e39a5c41fc from main to https://draftspace-mu.vercel.app. Vercel reported READY and the matching commit SHA. The project API showed both required variable names as sensitive and production-only. The team-specific alias returned HTTP 302. The public production alias passed the smoke script without Vercel credentials. The home page and demo users returned 200, the three expected accounts matched, the anonymous session returned 401, and demo sign-in, session retrieval, document listing and sign-out all returned 200. The direct deployment succeeded independently of the GitHub app connection.

At the time of the production smoke test, vercel git connect still returned HTTP 400 and requested installation of the Vercel GitHub integration. Direct Git pushes were successful. Automatic deployment on push was not verified at this point.

## Milestone 3

Codex inspected Next.js guidance, routes, authorization, the Tiptap allowlist and documentation. It added owner names to document lists and the caller's role to detail responses, keeping the schema intact. The interface uses the session API and existing persistence services.

During Chromium tests the browser released a create response before cleanup could read it. Tests now capture the returned ID before forwarding the real response. Codex removed three unchanged local test documents left by the interrupted run. The initial dashboard also showed buttons before it could accept input. Creation and import now wait for document loading. Tests wait for the list and scope alerts to avoid the Next.js route announcer. The font import was corrected against the installed stylesheets.

Codex inspected screenshots at 1280 by 720 and 390 by 844 for the account picker, workspace, editor and sharing dialog. The editor keeps save status and navigation visible while scrolling. Tests check horizontal overflow, browser exceptions and console errors apart from HTTP resource failures expected during denial and failure scenarios.

- npm test passed three Vitest tests.
- npm run test:e2e passed ten Playwright tests on local PostgreSQL, four API tests and six UI tests. Coverage includes persisted formatting, mobile import, sharing and revocation, failed saves and exit warnings, delayed requests and session recovery.
- npm run typecheck and npm run build passed. The Vercel project had no Git link, so the authenticated CLI is the release path.
