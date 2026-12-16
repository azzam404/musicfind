# musicfind

Agent instructions: AGENTS.md, CLAUDE.md, .cursorrules.

Browser automation via [agent-browser](https://github.com/vercel-labs/agent-browser) (submodule at vendor/agent-browser).

```
npm install -g agent-browser
agent-browser install
```

## Run locally

```
npm install
cp .env.example .env.local   # all values optional; see the comments
npm run dev
```

## Deploy (Vercel)

- Import the GitHub repo in Vercel (framework: Next.js, defaults are fine). Every push to `main`
  deploys to production.
- Functions run in `dub1` (Dublin), next to the Supabase database in eu-west-1 (`vercel.json`).
- Environment variable `DATABASE_URL`: use Supabase's **Transaction pooler** string (port `6543`).
  The direct `db.<ref>.supabase.co` host is IPv6-only. The client turns off prepared statements so it
  works through the pooler.
- Run `npm run db:migrate` from your machine after adding a migration; deploys don't run migrations.
