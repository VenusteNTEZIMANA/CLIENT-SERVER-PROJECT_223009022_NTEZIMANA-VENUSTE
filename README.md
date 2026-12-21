# HabitTracker

HabitTracker is a university client-server application for creating habits,
recording daily check-ins, and reviewing consistency over time.

## Features

- Landing page with email sign-up and sign-in entry points.
- Supabase email/password authentication, email confirmation, sign-out, and
  password recovery.
- Protected dashboard for creating, editing, and deleting habits.
- Daily check-ins, per-habit and overall streak analytics, and an activity
  heat map.
- Paginated Django API requests, profile details, and avatar uploads.

## Architecture

- **Frontend:** Next.js App Router, React, TypeScript, and Supabase SSR, hosted
  on Vercel.
- **Backend:** Django REST Framework, hosted on Render. It verifies Supabase
  access tokens and provides authenticated habit, check-in, and analytics APIs.
- **Authentication and data:** Supabase Auth issues user sessions. The
  frontend sends access tokens as bearer tokens; Django verifies them and
  applies API permissions. Profile and avatar features use the project's
  existing Supabase table and storage bucket.

The frontend does not grant roles. Django remains responsible for token
verification and authorization. The application expects its Supabase schema
and storage bucket to exist; it does not create or migrate them.

## Project layout

```text
backend/
  authentication/    Supabase token authentication endpoints
  checkins/          Check-in and streak analytics API
  config/            Django settings, URLs, and authentication
  habits/            Habit API and sample-data command
frontend-next/
  src/app/           Next.js pages and auth callback routes
  src/components/    Authentication and dashboard UI
  src/lib/            Supabase, Django API, and dashboard helpers
```

## Local development

### Django backend

Use a non-production database for local development. From the repository
root, create the Python environment and install backend dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Set-Location backend
```

The backend reads `backend/.env`. Configure the required local settings there,
including Supabase URL/key and Django settings, without committing that file.
For the isolated SQLite sample-data database, enable debug mode and the
explicit local SQLite switch in the current PowerShell session:

```powershell
$env:DEBUG = "true"
$env:USE_LOCAL_SQLITE = "true"
..\.venv\Scripts\python.exe manage.py migrate
..\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

Use `..\.venv\Scripts\python.exe manage.py seed_sample_data` only when the
isolated sample-data SQLite database is active. The command refuses other
database configurations. See [backend/README.md](./backend/README.md) for
backend setup and test commands.

### Next.js frontend

In another PowerShell window:

```powershell
Set-Location frontend-next
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
`NEXT_PUBLIC_API_URL` in the local environment. For local development, the API
URL should point to the running Django server without an `/api` suffix, for
example `http://127.0.0.1:8000`. Configure the backend's allowed frontend
origins to include the local Next.js origin.

## Validation

From `frontend-next/`:

```powershell
npm run lint
npx tsc --noEmit
npm run build
```

From `backend/`, with `DEBUG=true` and `USE_LOCAL_SQLITE=true` set for isolated
testing:

```powershell
..\.venv\Scripts\python.exe manage.py check
..\.venv\Scripts\python.exe manage.py test authentication habits checkins config
```

## Deployment

Vercel builds the Next.js application from `frontend-next/` using the Next.js
framework defaults. Configure the three `NEXT_PUBLIC_*` variables in the
appropriate Vercel environments; use the deployed Render API base URL for
`NEXT_PUBLIC_API_URL`. Configure Render with the backend's required Django,
database, Supabase, and allowed-host settings.

Set the Supabase Site URL to the deployed frontend origin and allow the
frontend's `/auth/callback` URL for confirmation and recovery redirects. Keep
the production database and authentication settings separate from local
development configuration.

For service-specific configuration, see
[frontend-next/README.md](./frontend-next/README.md) and
[backend/README.md](./backend/README.md).
