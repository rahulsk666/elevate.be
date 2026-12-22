# Elevate agent workflow

This file is the working log for agents on `elevate.be`. Update it when a phase starts, finishes, or a locked decision changes.

Frontend lives in `/Users/rahul/Documents/Code/React/elevate.fe`. This repo is the Nest API.

## How to work

- Stay on `develop` unless asked otherwise. `main` is production and is still the initial commit.
- Work one phase at a time. Stop at the end of each phase and wait for approval.
- Do not edit plan files unless asked.
- Keep Knex as the migration system. Run migrations only against local/test Postgres.
- Never commit, print, or load the production `.env` for tests.
- Tests are required. Mock Gemini in unit and e2e tests. Do not call a live model from tests.
- Verify with `npm run lint:ci`, `npm test`, `npm run test:e2e`, and `npm run build`.

## Locked product decisions

- Core: personal learning-plan copilot. Generate is preview only. Confirm writes `Course -> Roadmap -> Lesson`.
- Career/skill-gap planner is a supporting feature after the planner MVP.
- Course suggestions v1: match the user's library first, then AI drafts for gaps.
- Manual course creation stays available. Courses do not require videos.
- Nest is API and auth. Supabase is Postgres. Redis is deferred.
- LLM: Gemini Flash-Lite. `GEMINI_API_KEY` belongs in gitignored `.env.local`.
- YouTube v1: store and validate a pasted YouTube URL as lesson type `video`. The planner does not search YouTube.
- Public courses: authenticated users browse, enroll, and track their own progress on the original course. No cloning.
- `published` is public, `draft` is private, `archived` stays hidden from the catalog.
- Search and tutor stay owner-scoped.
- Swagger is mounted at `/swagger` only when `NODE_ENV !== 'production'`.

## Environment

| File | Role |
| --- | --- |
| `.env.example` | Committed dummy template |
| `.env.local` | Local development. Nest loads this in development |
| `.env.test` | Tests only. Must point at local Postgres. Use dummy SMTP values |
| `.env` | Production values on this machine. Gitignored. Do not use for tests |

Local DB: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.

Local Google login:

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- `OAUTH_CALLBACK_URL` and frontend redirect URI: `http://localhost:5173/auth/google/callback`
- `FRONTEND_URL=http://localhost:5173`

Production hosts are being set up: API on Render, frontend on Vercel, Postgres on hosted Supabase. Live URLs stay placeholders until those hosts exist.

Docker Compose loads SMTP from `.env.local`. The image must not bake in `SMTP_PASS`. CI uses dummy SMTP values. Render needs `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and a verified `MAIL_FROM` at runtime.

## Phase status

| Phase | Status | Notes |
| --- | --- | --- |
| 0 Toolchain | Done | Node 26.15.1, Nest 12, TypeScript 6 |
| 1 Foundation | Done | Owner-scoped APIs, tests, env split |
| 2 Docker / CI | Done | Local Supabase, Dockerfile, GitHub Actions |
| 3 Product schema | Done | Learner/skill/job/generation/progress tables. Commit `8e68dd6` |
| 4 Planner MVP | Done | Generate/confirm APIs. Commit `500de5d` |
| 5 Suggestions and career | Done | Library suggestions, JD gap report, planner jobTargetId. Commit `fa27a1e` |
| 6 Search / RAG | Done | Full-text search, pgvector chunks, hybrid search, cited tutor |
| 7 Materials, ownership, progress | Done | Video YouTube lessons, parent ownership, reorder, progress APIs, Swagger backfill |
| 8 AI quizzes | Done | Generate/submit/history APIs. Gemini mocked in tests |
| 9 Public catalog and enrollment | Done | Catalog, enroll/unenroll, enrolled read/progress |
| 10 Dashboard analytics | Done | Dashboard aggregates and quiz suggestions |
| 11 Resume skill gap | Done | PDF resume parse, learner skill write, job-target list/get |
| Password login | Done | Username/email/password, email-link verify/reset, Brevo SMTP mail |

## Current API surface

- Course, roadmap, and lesson CRUD with `link | pdf | repo | note | video` lessons
- Video lessons require a `youtube.com` or `youtu.be` URL
- `PATCH /api/roadmap/course/:id/order` and `PATCH /api/lesson/roadmap/:id/order`
- `GET/PUT /api/progress/lesson/:id`, `GET /api/progress/roadmap/:id`, `GET /api/progress/course/:id`
- Planner generate/confirm, including `video` lessons when a YouTube URL is present
- Quiz generate/list/get/attempt/history
- Published catalog, enroll/unenroll, enrolled read and progress
- `GET /api/analytics/dashboard` and `GET /api/analytics/quiz-suggestions`
- `POST /api/career/targets`, `GET /api/career/targets`, `GET /api/career/targets/:id`
- `POST /api/career/resume` multipart PDF parse; mapped skills written to `learner_skills`
- Owner-scoped search, hybrid search, and cited tutor
- Swagger at `/swagger` outside production, with JWT bearer auth
- `POST /api/auth/signup`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/login`
- `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, and `POST /api/auth/password`
- Verification and reset mail is sent from Nest through Brevo SMTP

## Next action

Password login APIs use name/email/username/password signup, email-link verification, forgot-password reset, and Brevo SMTP. Docker, CI, and Render now share that SMTP config. Live mail still needs `SMTP_USER`, `SMTP_PASS`, and a verified `MAIL_FROM` on Render. Host configuration and release stay blocked until Render, Vercel, GitHub secrets, and live URLs are available.
