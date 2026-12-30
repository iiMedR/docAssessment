# Draftspace

Draftspace is a shared document editor built with Next.js, Tiptap and PostgreSQL. [Open the public demo](https://draftspace-mu.vercel.app).

## Try the editor

1. Choose a demo account. Everyone can use all three accounts, so only enter disposable sample content.
2. Choose **New document** or **Import .txt**. Imports accept one UTF-8 text file up to 1 MiB. Blank lines become empty paragraphs and HTML remains literal text.
3. Rename the document, enter text and format it with headings, lists, bold, italic or underline. Undo and redo apply to editor content.
4. Wait for **Saved** before reloading. The app waits 650 ms after a change, then sends one save at a time. If saving fails, keep the tab open and choose **Retry save**. If the session expires, the recovery button reselects the original demo account before retrying.
5. Choose **Share** to grant access. Use the account menu to switch to the recipient and check **Shared with me**. Viewers can read. Editors can also rename and edit. Only the owner can change roles or revoke access.

Changes made in separate sessions use **last write wins**. There is no live synchronization, merging or version history. Reopen the document to see another person's edits or updated access. Unsaved edits live in the current tab. Browser exit prompts cannot protect against a tab crash or forced shutdown.

## Local setup

Use Node.js 24, npm 11 and Docker with Compose. Run these commands from the repository root.

1. Run `npm ci`.
2. Copy `.env.example` to `.env` (PowerShell users can run `Copy-Item .env.example .env`). Replace both occurrences of `replace_with_random_hex` with the same random value. Generate one with `node -p "require('crypto').randomBytes(24).toString('hex')"`. Keep the file private.
3. Set SESSION_SECRET in .env to an independent random value. Generate it with `node -p "require('crypto').randomBytes(32).toString('hex')"`. Use a separate secret per deployment and keep it server-side.
4. Run the following commands in order.

```sh
docker compose up -d --wait
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). PostgreSQL listens on loopback port 55432. Stop it with `docker compose down`. The named volume retains data and the original password between starts.

Seeding upserts Maya Chen, Leo Rivera and Sam Patel at `maya@example.test`, `leo@example.test` and `sam@example.test`. **Demonstration authentication only.** Anyone can select any seeded account. Use disposable data and keep the demo isolated from production.

## HTTP API

Use JSON for writes except imports. Retain the response cookie across requests. All document routes require a session.

| Method and path | Behavior |
| --- | --- |
| GET /api/demo-users | Public demo names and emails |
| POST /api/session | Select or switch using `{"email":"maya@example.test"}` |
| GET or DELETE /api/session | Current user or sign out |
| GET /api/documents | Accessible summaries with owner.name and OWNER, EDITOR or VIEWER access |
| POST /api/documents | Empty document, optional `{"title":"Notes"}` |
| POST /api/documents/import | Multipart field `file`, one UTF-8 .txt up to 1 MiB and 25,000 lines |
| GET /api/documents/:id | Read document including Tiptap JSON and the caller's access role |
| PATCH /api/documents/:id | Owner or editor updates title, content or both |
| GET /api/documents/:id/recipients | Owner discovers other seeded accounts |
| GET or POST /api/documents/:id/shares | Owner lists grants or creates one with `{"userId":"recipient-uuid","role":"VIEWER"}` |
| PATCH or DELETE /api/documents/:id/shares/:userId | Owner changes role with `{"role":"EDITOR"}` or revokes access |

Titles must contain 1–200 characters after trimming. JSON requests are limited to 4,000,000 bytes. Imports use the filename stem as the title and limit generated JSON to 3,900,000 bytes. Each line becomes a paragraph. A successful create returns 201. Errors use `{"error":"message"}` with 400 for invalid data, 401 for missing or invalid sessions, 403 for insufficient permissions, 404 for missing or inaccessible records, 409 for duplicate grants, 413 for oversized inputs and 415 for unsupported formats.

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

Playwright starts its own development server on port 3100. Use the seeded local database and the same .env for the server and tests. Tests delete their own documents after each case. Stop other Next.js development processes for this project first. Set CAPTURE_UI=1 when running the suite to save desktop and mobile Chromium screenshots in test-results. The build generates the Prisma client and compiles Next.js.

## Vercel and hosted PostgreSQL

Import the repository as a Next.js project with Node 24 and use `npm run build`. Set DATABASE_URL privately to the hosted PostgreSQL connection string with provider-required TLS. Use a pooled runtime URL where available. Supply DIRECT_URL to the migration job when a separate direct connection is required. Prisma CLI and seed prefer DIRECT_URL and fall back to DATABASE_URL.

Run `npm ci` and `npm run db:deploy` in a trusted release job before deploying. Keep preview and production databases separate. Seed only dedicated demo environments after client generation. Never expose database URLs through NEXT_PUBLIC variables.

For the assessment, use a dedicated free Neon project. Use the direct URL only for migration and seeding. Set the pooled DATABASE_URL and a new independent SESSION_SECRET as sensitive production variables on Vercel. Link the existing iiMedR/docAssessment repository with main as the production branch. Leave preview environments separate. The production domain must allow public access for reviewers.

Run `node scripts/verify-deployment.mjs https://YOUR-PROJECT.vercel.app` against the real production alias. The check uses no Vercel login or bypass token. It verifies the landing page, expected demo users, anonymous session rejection, sign-in, session cookie flags, authenticated document listing and sign-out. It creates no documents. To test a local production build, run `npm start` and use `http://127.0.0.1:3000` instead.

See [decisions](docs/DECISIONS.md) and the [AI workflow](docs/AI-WORKFLOW.md).
