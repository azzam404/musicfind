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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Agent skills
Installed project skills live in `.agents/skills/` (pinned in `skills-lock.json`; restore links with `npx skills install`):
- `frontend-design`: use for any UI work; pick a deliberate visual direction and avoid generic AI-looking layouts
- `web-design-guidelines`: run it to review accessibility and UX before calling UI done
- `vercel-react-best-practices`: React/Next.js performance patterns
- `vercel-composition-patterns`: component API design (avoid piling on boolean props)
