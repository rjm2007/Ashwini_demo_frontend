# Frontend repo (Ashwini_demo_frontend)

Next.js 14 App Router. All pages are client components under `src/app/(dashboard)/`. Deployed on Vercel from `main`.

## Key facts
- API client: `src/lib/api.ts` (axios). The base URL is `NEXT_PUBLIC_API_URL` (local `.env.local`: `http://localhost:3001`). The bearer token lives in `localStorage`. A 401 redirects to `/`.
- Roles are read from `localStorage.user` and only hide UI. The backend enforces access.
- Main screens: `/documents` and `/documents/[id]` (live pipeline, coverage, floating chat), `/upload`, `/review` and `/review/[id]`, `/defects` and `/defects/[id]`, `/dashboard`, `/api-keys` (admin), `/call` and `/call-logs` (voice).
- No state library: local state plus small hooks in `src/hooks/`.

## Conventions
- Poll only while something is processing, and stop when it is done.
- Fetch shared data (pending review count, user) once, not on every route change.
- Before adding a component, check `src/components/` (many near-duplicates exist).
