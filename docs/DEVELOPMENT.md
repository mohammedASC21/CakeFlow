# Development

## Setup

1. Install a supported Node.js version (Next.js requires Node.js 20.9 or newer) and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to your Supabase project's URL and publishable key. Never commit local environment files or secret keys.
4. Run `npm run dev` and open http://localhost:3000.

The placeholder pages can be built and viewed without Supabase credentials; the client utilities require them when called. Supabase Auth, database tables, row-level security, and session refresh are not implemented. Before adding protected features, configure those in Supabase and add the appropriate Next.js proxy/session refresh flow.

## Checks

- `npm run lint` checks ESLint.
- `npm run typecheck` checks TypeScript.
- `npm run build` creates a production build.
- `npm test` runs Vitest once tests have been added.

## Structure

- `src/app/` contains the App Router layout, routes, and global design tokens. Add route handlers here when needed.
- `src/components/layout/` contains the shared shell and placeholder UI; `src/components/ui/` is reserved for shadcn/ui components.
- `src/lib/supabase/` contains browser and server database client factories.
- `src/lib/validation/` is for shared Zod schemas; `src/lib/business/` is for domain rules.
- `src/lib/utils.ts` contains shared UI helpers; `tests/` is for tests.
- `components.json` configures shadcn/ui and `@/*` maps to `src/*`.
