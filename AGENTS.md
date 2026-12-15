# Project: musicfind

Stack: Next.js 16 (App Router) + PostgreSQL + Resend, Plausible.

## Commands
- npm install
- npm run dev
- npm run typecheck   # must pass before commit
- npm run lint        # autofix on save in editor
- npm test            # vitest
- npm run build       # CI runs this on every PR

## Layout
- src/app/        Routes
- src/lib/        Pure logic, DB, external API wrappers
- src/components/ UI primitives
- src/server/     Server-only utilities

## Architecture rules
- Server Components by default; 'use client' only when interactive
- DB access only inside src/lib/db/
- Named exports only (default exports allowed in route files)
- ISO strings at API/DB boundary, Date objects internally

## Tests
- Co-located: foo.ts -> foo.test.ts
- New code in src/lib/ requires a test
- vitest only — no other test runners

## Never do this
- Don't add a new ORM, HTTP client, or test runner without ADR
- Don't introduce client-side fetch for first paint
- Don't catch errors silently — log via src/lib/log.ts and rethrow
- Don't reformat unrelated code in unrelated PRs

## Style
- tailwind for styling
- Named exports only (default exports allowed in route files)
- ISO strings at API/DB boundary; Date objects internally

## Handoffs
- Plans live in /docs/plans/ as PLAN-<feature>.md
- Implementation notes in /docs/impl/ as IMPL-<feature>.md
- Reviews as /docs/review/REVIEW-<feature>.md

## Browser automation
Use `agent-browser` for browser automation. Before the first use, run
`agent-browser skills get core` and follow it.
Source is vendored at vendor/agent-browser (git submodule).
