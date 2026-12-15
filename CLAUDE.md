# Claude Code instructions

You are working in a real production repo (musicfind). Read this file
fully before touching code. When in doubt, ask before editing.

## Stack
Next.js 16 (App Router) + PostgreSQL + Resend, Plausible. Details in AGENTS.md.

## Loop you should run
1. Read the relevant files end-to-end before editing.
2. Make the smallest change that solves the task.
3. Run npm run typecheck — fix until clean.
4. Run npm test — fix until green.
5. Summarize what changed and why in your final reply.

## Commands you can run
- npm run dev / typecheck / lint / test / build
- git status / diff / log (read-only is always fine)
- agent-browser (browser automation — run `agent-browser skills get core` before first use)

## Commands to avoid without asking
- Anything destructive: rm -rf, git reset --hard, force push
- DB resets, seeding production, deploying
- Installing new packages — propose first, install after I confirm

## Editing rules
- Prefer Edit over Write. Don't rewrite files you only need to tweak.
- Don't reformat unrelated code. Keep diffs reviewable.
- Match existing patterns; if they're bad, flag it, don't silently change.
- One concern per commit when possible.

## When you're stuck
- Stop after two failed attempts at the same fix.
- Re-read the file rather than guessing.
- Surface the blocker in plain English; don't paper over it.

## Repo conventions
- Server Components by default; 'use client' only when interactive
- DB access only inside src/lib/db/
- Named exports only (default exports allowed in route files)
- ISO strings at API/DB boundary, Date objects internally

## Never do this
- Don't add a new ORM, HTTP client, or test runner without ADR
- Don't introduce client-side fetch for first paint
- Don't catch errors silently — log via src/lib/log.ts and rethrow
- Don't reformat unrelated code in unrelated PRs

## Output style
- Terse. Skip preamble. Skip "I'll now...".
- Code blocks for code, prose for reasoning.
- End with: what changed, what's left, what I'd review first.
