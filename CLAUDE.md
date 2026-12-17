# AI Use-Case Tracker

- Stack: React with Vite, Supabase, and Netlify.
- Folders: src/ for the app, public/ for static files, and supabase/migrations/ for SQL.
- Database tables: departments, profiles, and use_cases.
- Local commands: pnpm install, pnpm dev, and pnpm build.
- Use feature branches and GitHub pull requests.
- Enforce permissions in Supabase and keep secrets out of Git.
- Employee case editing lives in src/MyCases.jsx. Always filter by the session user and keep review fields read-only. Verify ownership policies in Supabase before deployment.
- ManagerReview.jsx uses the stored profile role and review_use_case RPC. Keep manager-only checks in the database and the employee view available to managers.
- Use .claude/skills/new-dashboard-card/SKILL.md for dashboard metrics. Run node --test src/metrics.test.js. Hours and tool rankings include In use cases only.
- For a fresh Supabase project, run the SQL in supabase/migrations/ once in filename order. Do not replay the baseline on an existing database.
- Sign up an employee named Demo User before running supabase/sample-use-cases.sql. Assign the separate demo manager role manually in Supabase. Only use fictional data and a dedicated public demo login.
- Employees submit without status or manager_comment. Only authors may edit submission details or delete their cases. Managers review through review_use_case.
- Test permissions in a disposable checkout with `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3` and `node supabase/tests/use-cases.mjs`. This simulates Supabase Auth locally.
