# AI Use-Case Tracker

- Stack: React with Vite, Supabase, and Netlify.
- Folders: src/ for the app, public/ for static files, and supabase/migrations/ for SQL.
- Database tables: departments, profiles, and use_cases.
- Local commands: pnpm install, pnpm dev, and pnpm build.
- Use feature branches and GitHub pull requests.
- Enforce permissions in Supabase and keep secrets out of Git.
- Employee case editing lives in src/MyCases.jsx. Always filter by the session user and keep review fields read-only. Verify ownership policies in Supabase before deployment.
