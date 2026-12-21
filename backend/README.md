# Django REST API

The backend provides the authenticated habit, check-in, and streak analytics
API. It verifies Supabase access tokens and uses PostgreSQL for its normal
database configuration.

## Requirements and configuration

- Python 3.12 or later
- Dependencies from `requirements.txt`
- A configured Django database and Supabase project

The settings module loads `backend/.env` when present. Configure the
environment variables required for the chosen environment:

- `SECRET_KEY`, `DEBUG`, and `ALLOWED_HOSTS`
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` for PostgreSQL
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`
- `USE_LOCAL_SQLITE` only when intentionally using the isolated local SQLite
  database

Do not commit `backend/.env` or use production credentials for local tests.
The Django secret key and database password must remain server-side.

## Windows PowerShell setup

From the repository root, create a virtual environment and install the
backend requirements:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Set-Location backend
```

For isolated local development, set `DEBUG` and `USE_LOCAL_SQLITE` in the
PowerShell session before running Django commands:

```powershell
$env:DEBUG = "true"
$env:USE_LOCAL_SQLITE = "true"
..\.venv\Scripts\python.exe manage.py check
..\.venv\Scripts\python.exe manage.py migrate
..\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

These commands must be run with the current directory set to `backend/`.
The local SQLite switch selects `sample_data.sqlite3`; it does not select or
modify `db.sqlite3` or the configured PostgreSQL database. Close the temporary
PowerShell session when finished to clear its environment overrides.

The optional sample-data command is restricted to that debug-only
`sample_data.sqlite3` database:

```powershell
..\.venv\Scripts\python.exe manage.py seed_sample_data
```

It creates sample habits and check-ins, is not run automatically, and refuses
other database configurations. Re-running it does not duplicate its sample
records.

## Tests

Run the application test packages with the isolated SQLite configuration
enabled as above:

```powershell
..\.venv\Scripts\python.exe manage.py test authentication habits checkins config
```

The test command runs the app test packages and avoids the standalone
`test_supabase_health.py` probe, which makes a read-only request to the
configured Supabase Auth health endpoint.

## API routes

- `/api/auth/` - authenticated user verification
- `/api/habits/` - habit operations
- `/api/checkins/` - check-ins and streak analytics
