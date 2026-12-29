# QuickDrop UG

QuickDrop is a parcel pickup and delivery service. Customers can create an account, submit parcel bookings, and view their own tracking history.

## Stack
- Next.js 14 App Router, TypeScript and Tailwind CSS
- Supabase Auth and PostgreSQL
- Isolated QuickDrop tables and Row Level Security policies prefixed with `qd_`
- Vercel deployment from the `main` branch

## Core routes
- `/` — parcel delivery landing page
- `/courier` — customer parcel booking and UGX quote
- `/tracking/[id]` — authenticated parcel tracking
- `/login` and `/signup` — Supabase email authentication
- `/my-orders` — authenticated customer's parcel orders
- `/api/orders/courier` — authenticated parcel booking API
- `/api/orders/mine` — authenticated order list
- `/api/orders/track/[code]` — authenticated tracking history

## Required environment variables
Set these in Vercel for Production, Preview and Development:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable/anon key

Do not expose a Supabase service-role key in browser code or public environment variables. Customer data access is restricted by RLS. QuickDrop uses only its own `qd_profiles`, `qd_orders`, and `qd_tracking_events` tables in the shared Supabase project. Existing BrightNest Cleaning tables and policies are separate and must not be modified.

Email confirmation behavior is controlled in Supabase Auth settings. New user profiles are created by a QuickDrop-specific trigger on `auth.users`.
