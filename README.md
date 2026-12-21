# Elevate API (`elevate.be`)

Backend REST API for the **Elevate** learning platform, built with **NestJS** and **PostgreSQL**.

The service currently covers core modules for authentication, users, courses, roadmaps, and lessons.

## Tech Stack

- **Framework:** NestJS 11 (TypeScript)
- **Database:** PostgreSQL (via `pg`)
- **Migrations:** Knex
- **Auth:** JWT access/refresh tokens, Google OAuth, GitHub OAuth
- **Validation:** `class-validator` + `class-transformer` (global `ValidationPipe`)
- **API Docs:** Swagger (`@nestjs/swagger`)

## Project Structure

```text
src/
  app/
    auth/        # OAuth login, JWT/refresh auth, guards, strategies
    user/        # User endpoints and data access
    course/      # Course CRUD/search
    roadmap/     # Roadmap CRUD + course-roadmap linking
    lesson/      # Lesson CRUD + roadmap-lesson linking
  common/        # Shared decorators (@Public, @User)
  config/        # Environment-based config modules
  database/      # PostgreSQL pool service + transaction helper
  main.ts        # App bootstrap
migrations/      # Knex migration files
knexfile.ts      # Knex configuration
```

## Prerequisites

- Node.js (LTS recommended)
- npm
- A PostgreSQL database

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Create a `.env` file in the project root (see [Environment Variables](#environment-variables)).

3. **Run database migrations**

   ```bash
   npm run migrate:latest
   ```

4. **Start the API (development)**

   ```bash
   npm run start:dev
   ```

By default, the server runs on `http://localhost:3000` (or `PORT` from `.env`).

## Environment Variables

```env
# App
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# Database
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB_NAME

# JWT
JWT_SECRET=your_jwt_access_secret
JWT_EXPIRE_IN=1d
REFRESH_JWT_SECRET=your_jwt_refresh_secret
REFRESH_JWT_EXPIRE_IN=7d

# Google OAuth (used by src/config/google-oauth.config.ts)
OAUTH_CLIENT_ID=your_google_client_id
OAUTH_CLIENT_SECRET=your_google_client_secret
OAUTH_CALLBACK_URL=your_google_callback_url

# GitHub OAuth (used by src/config/github-oauth.config.ts)
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
```

### Notes

- `FRONTEND_URL` is used as the CORS origin (`credentials: true`).
- `DATABASE_URL` is used by both the Nest app (`pg` pool) and Knex migrations.
- `NODE_ENV=production` enables SSL mode for the runtime PostgreSQL pool.
- Google/GitHub login endpoints expect an OAuth `code` from the client.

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
npm run format

# Tests (Jest configured)
npm run test
npm run test:watch
npm run test:cov
npm run test:e2e

# Database migrations (Knex)
npm run migrate:make
npm run migrate:latest
npm run migrate:rollback
```

## API Overview

- **Global API prefix:** `/api`
- **Swagger UI:** `/swagger` (e.g. `http://localhost:3000/swagger`)

### Main route groups

- `POST /api/auth/google/login` — Google OAuth code login (public)
- `POST /api/auth/github/login` — GitHub OAuth code login (public)
- `POST /api/auth/refresh` — Refresh access/refresh tokens (public + refresh token guard)
- `POST /api/auth/signout` — Sign out current user (protected)
- `/api/user` — User endpoints (profile, CRUD operations)
- `/api/course` — Course endpoints (create/list/search/update/delete)
- `/api/roadmap` — Roadmap endpoints (create/list/search/update/delete, by course)
- `/api/lesson` — Lesson endpoints (create/list/search/update/delete, by roadmap)

> Most routes are protected by a global JWT guard. Public routes are explicitly marked with `@Public()`.

## Authentication

- Protected endpoints require an `Authorization: Bearer <access_token>` header.
- Refresh flow uses a bearer refresh token and validates it against a hashed refresh token stored for the user.
- OAuth login endpoints create a user record on first login (based on email/profile data).

## Development Notes / Current Status

This repository is an early-stage MVP backend. A few things to be aware of:

- Test scripts are configured, but automated tests are not added yet.
- Knex is used for migrations; runtime queries use raw SQL through `pg`.
- Environment validation is minimal (no schema validation at startup).
- Deployment/containerization files (Docker/CI) are not included yet.

## License

UNLICENSED (private project).
