# Architectural decisions

- Keep one Next.js App Router application and one PostgreSQL database. Introduce service and authorization modules when the first use cases exist. The placeholder page needs neither a database connection nor an API.
- Use UUIDs for identity and unique email addresses for repeatable demo seeding. User deletion is restricted while documents are owned to prevent accidental data loss.
- Keep ownership on Document. A DocumentShare pairs a recipient with a document and defaults to VIEWER. Its composite primary key prevents conflicting roles. Removing either endpoint removes its grants. Index recipient lookups and owner lists ordered by update time.
- Store Tiptap JSON in JSONB so marks and document structure survive edits. The default is an empty paragraph. Validate against the editor schema when implementing writes.
- Future account selection is demonstration authentication only. Anyone able to select a demo identity can impersonate it. Resolve identity from a server-verified session and check ownership or grants on every operation. Never authorize from a client-supplied user ID. Only owners should manage grants. No authentication or document endpoints exist yet.
- Keep migration and seed commands separate from builds. Hosted builds can generate the client without database credentials and cannot accidentally insert demo users.

- Keep the Prisma CLI, client and PostgreSQL adapter on the same 7.10.1 release. npm audit proposed Prisma 8, but matching client and adapter releases were unavailable during setup. Override effect and mysql2 within their existing major versions to resolve the advisories. Reevaluate these overrides when upgrading Prisma.
