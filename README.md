# Elevate API (`elevate.be`)

Backend REST API for the **Elevate** learning platform, built with **NestJS** and **PostgreSQL**.

The service covers authentication, users, courses, roadmaps, lessons, planner, suggestions, career, search, and tutor APIs. Nest remains the API and auth layer. Supabase is used as Postgres locally and in production.

## Tech Stack

- **Framework:** NestJS 12 (TypeScript 6)
- **Runtime:** Node.js 26.15.1
- **Database:** PostgreSQL via `pg` (local Supabase or hosted Supabase)
- **Migrations:** Knex
- **Auth:** JWT access/refresh tokens, Google OAuth, GitHub OAuth, username/email password login
- **Validation:** `class-validator` + `class-transformer` (global `ValidationPipe`)
- **API Docs:** Swagger (`@nestjs/swagger`)

## Project Structure

```text
src/
  app/
    auth/        # OAuth, password login, email-link verify/reset, JWT/refresh auth
    user/        # Profile endpoints
    course/      # Course CRUD/search
    roadmap/     # Roadmap CRUD + course-roadmap linking
    lesson/      # Lesson CRUD + roadmap-lesson linking
    planner/     # Generate preview and confirm course trees
    suggestions/ # Library-first course suggestions
    career/      # Job targets, resume parse, and skill-gap reports
    search/      # Hybrid full-text and vector search
    tutor/       # Cited answers from owned lesson chunks
    health/      # Public health check
  common/        # Shared decorators (@Public, @User)
  config/        # Environment loading, validation, and config modules
  database/      # PostgreSQL pool service + transaction helper
  main.ts        # App bootstrap
migrations/      # Knex migration files
knexfile.ts      # Knex configuration
supabase/        # Local Supabase CLI project
```

## Prerequisites

- Node.js 26.15.1 (`nvm use`)
- npm
- Docker
- Supabase CLI

## Environment files

The current local `.env` file is the **production** environment and points at hosted Supabase. Keep it gitignored. Do not commit it, print secrets, or run tests against it.

| File | Purpose | Committed |
| --- | --- | --- |
| `.env.example` | Dummy keys for local and production | Yes |
| `.env.local` | Local development secrets | No |
| `.env.test` | Unit/e2e test secrets | No |
| `.env` | Production values currently used on this machine | No |

Load order: process env first, then `.env.${NODE_ENV}`, then `.env.local`, then `.env`. Tests load only `.env.test` plus process env.

Copy `.env.example` to `.env.local` for local work.

## Setup

1. **Install dependencies**

   ```bash
   nvm use
   npm install
   ```

2. **Start local Supabase Postgres**

   ```bash
   supabase start
   ```

   Local database URL:

   ```env
   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
   DATABASE_SSL=false
   ```

3. **Configure `.env.local`** using `.env.example`.

4. **Run database migrations** against local Supabase only:

   ```bash
   NODE_ENV=development npm run migrate:latest
   ```

5. **Start the API**

   ```bash
   npm run start:dev
   ```

By default, the server runs on `http://localhost:3000` (or `PORT` from env).

## Docker

Local Supabase stays on the host. The API container talks to it through `host.docker.internal:54322`. The container reads Brevo SMTP settings from `.env.local`. If `SMTP_USER`, `SMTP_PASS`, or `MAIL_FROM` is missing, development logs the verification or reset URL instead of sending mail.

```bash
supabase start
docker compose up --build
```

## Environment Variables

```env
# App
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# Database
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
DATABASE_SSL=false

# JWT
JWT_SECRET=your_jwt_access_secret
JWT_EXPIRE_IN=1d
REFRESH_JWT_SECRET=your_jwt_refresh_secret
REFRESH_JWT_EXPIRE_IN=7d

# Google OAuth
OAUTH_CLIENT_ID=your_google_client_id
OAUTH_CLIENT_SECRET=your_google_client_secret
OAUTH_CALLBACK_URL=your_google_callback_url

# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001

# Mail (Brevo SMTP)
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=your_brevo_smtp_login
SMTP_PASS=your_brevo_smtp_key
MAIL_FROM=Elevate <noreply@example.com>
```

### Notes

- `FRONTEND_URL` is used as the CORS origin (`credentials: true`).
- `DATABASE_URL` is used by both the Nest app (`pg` pool) and Knex migrations.
- `DATABASE_SSL=true` is required for hosted Supabase. Local Supabase uses `DATABASE_SSL=false`.
- Production Nest/Render should use the hosted Supabase **session pooler** on port `5432`. Do not use the transaction pooler on port `6543` for this persistent API.
- Production secrets belong in Render/GitHub secrets. Do not commit a production `.env` file.
- Production `FRONTEND_URL` is the Vercel origin, for example `https://<vercel-app>`.
- Production `OAUTH_CALLBACK_URL` must match the frontend Google redirect URI, for example `https://<vercel-app>/auth/google/callback`.
- Google/GitHub login endpoints expect an OAuth `code` from the client.
- Password signup, verification, and reset emails are sent from Nest through Brevo SMTP using `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.
- Verification and reset mail use branded Nest HTML and plain-text templates.
- `SMTP_USER` is the Brevo SMTP login. `SMTP_PASS` is a Brevo SMTP key, not an API key or account password.
- `MAIL_FROM` must be a sender address already verified in Brevo.
- Nest connects to `smtp-relay.brevo.com` on port `587` with STARTTLS.
- Verification links expire in 24 hours. Reset links expire in 1 hour.
- Enable the `vector` extension on hosted Supabase before the Phase 6 migration if `CREATE EXTENSION vector` is blocked.

## Scripts

```bash
# Development / runtime
npm run start
npm run start:dev
npm run start:debug
npm run start:prod

# Build
npm run build

# Lint / format
npm run lint
npm run lint:ci
npm run format

# Tests
npm test
npm run test:watch
npm run test:cov
npm run test:e2e

# Database migrations (Knex)
npm run migrate:make
npm run migrate:latest
npm run migrate:latest:test
npm run migrate:rollback
```

## API Overview

- **Global API prefix:** `/api`
- **Swagger UI:** `/swagger` in non-production environments (e.g. `http://localhost:3000/swagger`). Production does not mount Swagger.
- **Health:** `GET /api/health`

### Main route groups

- `POST /api/auth/google/login` — Google OAuth code login (public)
- `POST /api/auth/github/login` — GitHub OAuth code login (public)
- `POST /api/auth/signup` — name/email/username/password signup; emails a verification link and does not issue tokens
- `POST /api/auth/verify-email` — verify the signup link token and issue tokens
- `POST /api/auth/resend-verification` — resend a verification link
- `POST /api/auth/login` — username or email plus password login
- `POST /api/auth/forgot-password` — request a password reset link
- `POST /api/auth/reset-password` — set a new password with the reset token
- `POST /api/auth/password` — set or change the current user password
- `POST /api/auth/refresh` — Refresh access/refresh tokens (public + refresh token guard)
- `POST /api/auth/signout` — Sign out current user (protected)
- `/api/user` — Profile and patch for the current user
- `/api/course` — Course endpoints scoped to the current user
- `/api/roadmap` — Roadmap endpoints scoped to the current user
- `/api/lesson` — Lesson endpoints scoped to the current user
- `POST /api/planner/generate` and `POST /api/planner/confirm`
- `POST /api/suggestions/courses`
- `POST /api/career/targets`, `GET /api/career/targets`, `GET /api/career/targets/:id`
- `POST /api/career/resume` — multipart PDF resume parse, bio extraction, and skill mapping
- `POST /api/search` and `POST /api/search/reindex`
- `POST /api/tutor/ask`

Users can create courses without videos. Lessons are `link`, `pdf`, `repo`, `note`, or `video`. Video lessons require a YouTube URL. Note lessons do not require a URL.

- `/api/progress` — lesson progress and course/roadmap completion rollups
- `PATCH /api/roadmap/course/:id/order` and `PATCH /api/lesson/roadmap/:id/order` — reorder owned content
- `/api/quiz` — generate, take, and review quizzes
- `GET /api/catalog/courses`, `POST /api/course/:id/enroll`, `POST /api/course/:id/publish`
- `/api/analytics/dashboard` and `/api/analytics/quiz-suggestions`

> Most routes are protected by a global JWT guard. Public routes are explicitly marked with `@Public()`. Private course trees stay owner-only. Published courses can be read by enrolled learners.

## Authentication

- Protected endpoints require an `Authorization: Bearer <access_token>` header.
- Refresh flow uses a bearer refresh token and validates it against a hashed refresh token stored for the user.
- OAuth login endpoints create a user record on first login (based on email/profile data). OAuth emails are treated as verified.
- Password accounts sign up with name, username, email, and password, then verify the email with a link before login.
- Forgot password sends a reset link only for verified accounts that already have a password. OAuth-only accounts can set a password while signed in.

## CI/CD

GitHub Actions:

- Pull requests and `develop`/`main` pushes run lint, unit tests, e2e tests, build, and a Docker image build.
- CI starts Postgres for e2e and never uses the production database.
- CI uses dummy `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM` values. Tests mock mail delivery and do not open a Brevo connection.
- Pushes to `main` run hosted migrations, trigger the Render deploy hook, and retry the production health check. Live Brevo credentials stay on the Render service, not in GitHub Actions.

Render API service:

- Docker web service for this repo
- Health check path `/api/health`
- Leave Render auto-deploy off so GitHub Actions can migrate first, then call the deploy hook
- Set runtime env on the service: `NODE_ENV`, `FRONTEND_URL`, `DATABASE_URL`, `DATABASE_SSL=true`, JWT, OAuth, Gemini, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`
- Production returns `503 Mail delivery is not configured` if `SMTP_USER`, `SMTP_PASS`, or `MAIL_FROM` is missing

Required GitHub secrets for production:

- `DATABASE_URL` — hosted Supabase session pooler URL
- `RENDER_DEPLOY_HOOK_URL` — Render service Settings deploy hook, not the public API URL
- `PRODUCTION_HEALTH_URL` — production health URL, for example `https://<render-app>/api/health`

`develop` is for PRs/CI. `main` is production.

## License

UNLICENSED (private project).
