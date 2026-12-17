# AI Use-Case Tracker

- Stack: React with Vite, Supabase, and Netlify.
- Folders: src/ for the app, public/ for static files, and supabase/migrations/ for SQL.
- Database tables: departments, profiles, and use_cases.
- Local commands: pnpm install, pnpm dev, and pnpm build.
- Use feature branches and GitHub pull requests.
- Enforce permissions in Supabase and keep secrets out of Git.
- Apply migrations in filename order. Submit cases without status or manager_comment. Only managers may update those fields. Only authors may edit the original details or delete their cases.
- To test permissions without hosted credentials, run `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3` in a disposable checkout, then `node supabase/tests/use-cases.mjs`. The test simulates Supabase Auth locally.
