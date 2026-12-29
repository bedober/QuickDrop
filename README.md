# QuickDrop UG

QuickDrop is a parcel pickup and delivery web app. Customers set their own delivery offer; approved riders can accept an open offer and update delivery progress.

## Stack
- Next.js 15 App Router, TypeScript and Tailwind CSS
- Supabase Auth and PostgreSQL
- Vercel deployment from the `main` branch
- Isolated QuickDrop tables and policies prefixed with `qd_`

## Main routes
- `/` — landing page
- `/courier` — customer booking and delivery offer
- `/login` and `/signup` — Supabase email/password and Google OAuth
- `/account` and `/my-orders` — customer account and order history
- `/tracking/[id]` — authenticated tracking history and rider GPS map
- `/rider` — approved rider offer queue, active deliveries, GPS sharing and status progression

## Required Vercel environment variables
Set for Production, Preview and Development:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase publishable key or legacy anon key)

Never put a Supabase service-role key or Google OAuth client secret in browser code or a `NEXT_PUBLIC_` variable. Configure Google OAuth credentials only in Supabase Auth provider settings.

## Supabase isolation and security
QuickDrop uses `qd_profiles`, `qd_orders`, `qd_tracking_events`, and `qd_live_locations`. Row-level security is enabled. BrightNest Cleaning tables, data and policies in the shared project are separate and must remain untouched.

New Auth users receive a customer profile through a QuickDrop-specific trigger. Rider access must be approved by an administrator by changing the profile role to `rider`; do not allow customers to set their own role. Rider offer acceptance is atomic and first-acceptance wins. Rider delivery status changes are restricted to accepted → picked up → in transit → delivered.

## Live GPS
Riders must open `/rider`, grant browser location permission, and start sharing on an active delivery. The browser sends GPS updates about every 10 seconds while the page remains open. Customers must be signed in as the parcel owner to see the rider's last reported position. The tracking page polls for updates; this is periodic refresh, not a WebSocket stream. Location sharing stops when the rider stops it or closes the page.

## Remaining operational setup
- Configure and test Google OAuth in Supabase Auth using the correct Google client ID/secret and callback URL.
- Enable Supabase leaked-password protection in Auth settings.
- Approve rider accounts manually until an admin approval workflow is built.
- Payments, package-photo storage, password-reset UX and end-to-end live production tests are not yet implemented.
- Confirm a Vercel build reaches READY before treating a commit as deployed.

## Local development
```bash
npm install
npm run dev
```
