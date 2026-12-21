This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Supabase authentication configuration

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` from the existing Supabase project's public
configuration. Do not put a `service_role` key in frontend code or expose it
through a `NEXT_PUBLIC_` variable. `.env.local` is ignored by Git.

The Supabase browser and server clients use cookie-based sessions through
`@supabase/ssr`. `src/proxy.ts` refreshes sessions, and
`src/lib/api/authenticated-fetch.ts` provides a bearer-token fetch helper for
the Django API. Django must verify the JWT and enforce roles and permissions;
the frontend does not send or authorize roles.

## Dashboard API configuration

Set `NEXT_PUBLIC_API_URL` to the Django server base URL (the same base URL used
by the Vite app's `VITE_API_URL`, without the trailing `/api`). The dashboard
uses the authenticated fetch helper for Django habit, check-in, and streak
requests. Profile details and avatar uploads use the existing Supabase
`profiles` table and `avatars` storage bucket; this app does not create or alter
Supabase schema or data automatically.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
