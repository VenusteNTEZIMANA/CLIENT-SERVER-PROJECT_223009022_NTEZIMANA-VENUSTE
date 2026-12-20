# Backend

The default database configuration is PostgreSQL. To use the isolated local
sample-data database, enable `DEBUG` and `USE_LOCAL_SQLITE` in a temporary
development shell. This selects `sample_data.sqlite3`, not the existing
`db.sqlite3` or the configured PostgreSQL database.

On Windows PowerShell:

```powershell
$env:DEBUG = "true"
$env:USE_LOCAL_SQLITE = "true"
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_sample_data
```

The seed command refuses to run unless `DEBUG` is enabled and the active
database is exactly `sample_data.sqlite3` using SQLite. It is not run
automatically. It creates ten sample habits and three dated check-ins per
habit. Re-running it preserves existing rows and creates no duplicates.

Close the temporary PowerShell session after seeding to discard its environment
variables. Production continues to use the PostgreSQL configuration and cannot
run this command successfully.
