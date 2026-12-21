# HabitTracker Next.js frontend

The official HabitTracker web frontend is a responsive Next.js App Router
application. It provides the public landing page, Supabase email
authentication, password recovery, and a protected habit dashboard backed by
the Django REST API.

## Technology

- Next.js 16 and React 19
- TypeScript
- Supabase Auth with `@supabase/ssr` and `@supabase/supabase-js`
- Django REST Framework API using Supabase bearer-token verification
- CSS Modules and global CSS

## Prerequisites

- Node.js 20.9 or later and npm
- A configured Supabase project
- The Django backend running and reachable from the frontend

## Install and run locally

From the repository root, in PowerShell:

```powershell
Set-Location frontend-next
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open `http://localhost:3000`. Keep `.env.local` local and untracked. Update the
local environment values for your development setup.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL used by the browser and server clients. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase anon/publishable key for client authentication. |
| `NEXT_PUBLIC_API_URL` | Django API origin, without an `/api` suffix. |

These are public frontend configuration values. Never use a Supabase
`service_role` key or place a private key, database password, or other server
secret in a `NEXT_PUBLIC_*` variable.

## Supabase authentication

The browser and server clients use Supabase SSR cookie sessions. The Next.js
proxy refreshes sessions; auth forms support email/password sign-up and
sign-in, email confirmation, sign-out, and password recovery. The
`/auth/callback` route exchanges PKCE codes or verifies supported token-hash
links before directing the user to the next same-origin route.

In the Supabase Dashboard, set the Site URL to the deployed frontend origin
and allow the callback URL for each environment, for example:

- `https://<your-vercel-domain>/auth/callback`
- `http://localhost:3000/auth/callback` for local development

The application expects the existing Supabase profile table and avatar
storage bucket. It does not create or migrate Supabase schema.

## Django API integration

Set `NEXT_PUBLIC_API_URL` to the backend origin, such as
`http://127.0.0.1:8000` locally or the configured Render service in
production. Do not append `/api`; the frontend adds API paths itself.

Authenticated API calls send the current Supabase access token as
`Authorization: Bearer <token>`. Django verifies the JWT and enforces
permissions; frontend role values are not trusted. The dashboard uses the
API for habits, check-ins, pagination, and streak analytics. Configure the
backend's allowed frontend origins to include the active Next.js origin.

## Validation commands

Run these from `frontend-next/`:

```powershell
npm run lint
npx tsc --noEmit
npm run build
```

## Production deployment

The frontend is hosted on Vercel. Set the Vercel Root Directory to
`frontend-next`, use the Next.js framework defaults, and configure the three
environment variables above for the appropriate deployment environments.
For Production, `NEXT_PUBLIC_API_URL` must point to the deployed Django API.
The backend is hosted separately on Render; coordinate its CORS/allowed-origin
settings with the frontend domain.

Before enabling production authentication, verify the Supabase Site URL,
callback redirect allowlist, and email templates. A successful local build
does not verify a live Supabase sign-in or recovery flow.

## Further reading

Official framework resources:

- [Next.js documentation](https://nextjs.org/docs)
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Additional deployment reference

See the [Vercel deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying).

Follow the project-specific Vercel settings described in the Production deployment section above.
