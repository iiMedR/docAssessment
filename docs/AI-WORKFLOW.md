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
