# Architectural decisions

- Keep one Next.js App Router application and one PostgreSQL database. Route handlers call server modules for persistence and authorization.
- Use UUIDs for identity and unique email addresses for repeatable demo seeding. User deletion is restricted while documents are owned to prevent accidental data loss.
- Keep ownership on Document. A DocumentShare pairs a recipient with a document and defaults to VIEWER. Its composite primary key prevents conflicting roles. Removing either endpoint removes its grants. Index recipient lookups and owner lists ordered by update time.
- Store Tiptap JSON in JSONB so marks and document structure survive edits. The default is an empty paragraph. Validate against the editor schema when implementing writes.
- Account selection is demonstration authentication only. Anyone able to select a demo identity can impersonate it. Never authorize from a client-supplied user ID.
- Keep migration and seed commands separate from builds. Hosted builds can generate the client without database credentials and cannot accidentally insert demo users.

- Keep the Prisma CLI, client and PostgreSQL adapter on the same 7.10.1 release. npm audit proposed Prisma 8, but matching client and adapter releases were unavailable during setup. Override effect and mysql2 within their existing major versions to resolve the advisories. Reevaluate these overrides when upgrading Prisma.

## Backend milestone

- App Router handlers delegate to server modules. The public selector lists seeded emails. The server resolves an allowlisted email to a database identity and signs its UUID and expiry with HMAC-SHA256. The HttpOnly, SameSite=Lax cookie expires after eight hours and uses Secure in production. Switching replaces it and signing out clears it. A copied cookie remains usable until expiry or secret rotation.
- Resolve the seeded user on every authenticated request. Apply ownership or grant predicates directly to reads and updates so writes require current editor access. Hide inaccessible documents with 404. Return 403 for a known document when a grant lacks the required privilege. Ownership is immutable through the API. Owner checks guard recipient discovery and all grant operations. The database primary key handles concurrent duplicate grants.
- Validate a bounded subset of StarterKit JSON for paragraphs, headings, hard breaks, ordered and bullet lists, bold, italic and underline. Extend the allowlist alongside future toolbar changes. Reject unsupported attributes and marks. Decode imports strictly as UTF-8 and preserve empty lines as paragraphs. Bound upload bytes, generated JSON size, line count and tree depth to control memory use.
- Generate a CommonJS Prisma client to support Playwright database assertions in this project. No schema migration or additional dependency was required.

## Deployment preparation

- Retain the existing public iiMedR/docAssessment repository and main branch. Use ordinary fast-forward pushes. Keep provider state, local credentials and environment files out of version control. Only the placeholder .env.example belongs in the repository.
- Keep cloud provisioning separate from application startup. Require a verified free Neon organization and Vercel Hobby scope before creating resources. The intended setup uses a direct Neon connection for migration and seed operations, a pooled connection at runtime and an independent production session secret.
- Check reviewer access with an unauthenticated HTTP client that rejects redirects before testing the demo login. The smoke script keeps cookies in memory and prints only request paths, status codes and check summaries.

- Use https://draftspace-mu.vercel.app as the reviewer URL. This production alias passed anonymous access checks. The team-specific alias redirected, so there was no need to weaken preview protection.
- The dedicated Neon Free project runs PostgreSQL 17 in aws-us-east-1. The Vercel Hobby project uses only the pooled DATABASE_URL and a separate randomly generated SESSION_SECRET in production. Both are sensitive. The direct URL stayed in the migration process environment. Deployment exclusions cover local environment files, provider state and generated output.

## Frontend milestone

- Server pages resolve the signed session on entry to / and /documents/[id]. The UI calls the existing HTTP endpoints. No account is stored in browser storage. A request can include the expected account email to reject stale tabs when another tab changes the cookie. This check can only refuse a request. The signed session determines the actor.
- List responses include the owner's name. List and detail queries use the same role calculation and return only the current user's access. The server still checks permission on each operation.
- Tiptap StarterKit disables links, blockquotes, strike, code, code blocks and horizontal rules to match the server allowlist. Disabling automatic trailing nodes preserves the loaded document structure. Use native dialogs for keyboard focus and Escape handling, Lucide for controls and locally served DM Sans for typography.
- Debounce title and content changes together for 650 ms. Keep a local revision counter and serialize writes. Only acknowledge the sent revision, then send a newer snapshot if needed. No response replaces the editor buffer. Back navigation and account changes flush pending writes first. A failed write keeps the draft and blocks these actions. The browser receives a beforeunload warning while changes are unacknowledged.
- Concurrent sessions use last-write-wins snapshots. Reopening fetches the persisted content and current permissions. Local counters coordinate one tab only. They are not a server-side version history.
