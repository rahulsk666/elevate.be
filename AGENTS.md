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
- Career/skill-gap planner comes after the planner MVP.
- Course suggestions v1: match the user's library first, then AI drafts for gaps.
- Manual course creation stays available. Courses do not require videos.
- Nest is API and auth. Supabase is Postgres. Redis is deferred.
- LLM: Gemini Flash-Lite. `GEMINI_API_KEY` belongs in gitignored `.env.local`.
- YouTube lesson videos were discussed after Phase 4 planning. They are not in the Phase 4 implementation. Ask before adding them.

## Environment

| File | Role |
| --- | --- |
| `.env.example` | Committed dummy template |
| `.env.local` | Local development. Nest loads this in development |
| `.env.test` | Tests only. Must point at local Postgres |
| `.env` | Production values on this machine. Gitignored. Do not use for tests |

Local DB: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.

Local Google login:

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- `OAUTH_CALLBACK_URL` and frontend redirect URI: `http://localhost:5173/auth/google/callback`
- `FRONTEND_URL=http://localhost:5173`

Production is not set up. There is no live frontend or API host yet.

## Phase status

| Phase | Status | Notes |
| --- | --- | --- |
| 0 Toolchain | Done | Node 26.15.1, Nest 12, TypeScript 6 |
| 1 Foundation | Done | Owner-scoped APIs, tests, env split |
| 2 Docker / CI | Done | Local Supabase, Dockerfile, GitHub Actions |
| 3 Product schema | Done | Learner/skill/job/generation/progress tables. Commit `8e68dd6` |
| 4 Planner MVP | Done | Generate/confirm APIs. Commit `500de5d` |
| 5 Suggestions and career | Done | Library suggestions, JD gap report, planner jobTargetId |
| 6 Search / RAG | Not started | After planner confirm works |

## Current Phase 5 surface

- `POST /api/suggestions/courses` `{ goal, weeklyHours? }` — library match first, then AI drafts
- `POST /api/career/targets` `{ title, jdText? }` — save JD, extract canonical skills, return gap report
- `POST /api/planner/generate` `{ goal?, weeklyHours?, jobTargetId? }`
- `POST /api/planner/confirm` `{ generationId, draft }`
- `npm run eval:planner` — JSON validity, hour budget, skill coverage
- Prompt versions `planner.v1`, `suggestion.v1`, `career.v1`

Phase 4/5 draft lessons are `link`, `pdf`, `repo`, or `note`. No YouTube search yet.

## Next action

Wait for Phase 6 approval. Do not start Phase 6 until asked.

If the next request is YouTube videos on generated lessons, treat that as a planner change, not Phase 6.
