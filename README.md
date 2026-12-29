# QuickDrop UG

QuickDrop is a parcel pickup and delivery service. Customers can create an account, submit parcel bookings, and receive a tracking reference.

## Stack
- Next.js 14 App Router, TypeScript and Tailwind CSS
- NextAuth credentials, optional OAuth providers and WebAuthn passkeys
- Neon PostgreSQL using `@neondatabase/serverless`
- Vercel deployment from the `main` branch

## Core routes
- `/` — parcel delivery landing page
- `/courier` — authenticated parcel booking and UGX quote
- `/tracking/[id]` — parcel tracking page
- `/login` and `/signup` — customer authentication
- `/api/orders/courier` — authenticated parcel booking API
- `/api/health` — service health check

## Required environment variables
Set these in Vercel for Production, Preview and Development:
- `DATABASE_URL` — Neon PostgreSQL connection string (required)
- `NEXTAUTH_URL` — canonical deployed application URL
- `NEXTAUTH_SECRET` — long, random secret

OAuth credentials are optional. Set the relevant provider client ID and secret only when that provider is configured.

The API creates the required customer and parcel-order tables when the corresponding feature is first used. Never commit real environment values or secrets to Git.
