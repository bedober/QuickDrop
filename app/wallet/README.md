# QuickDrop Wallet setup

The wallet uses an immutable transaction record and a server-side balance credit after Pesapal confirms a successful UGX transaction. It never credits from the browser return URL or from the IPN notification alone.

Configure these Vercel environment variables for the QuickDrop project (Production, Preview and Development as appropriate):

- `SUPABASE_SERVICE_ROLE_KEY` — Supabase project service-role key; keep encrypted/server-only.
- `PESAPAL_CONSUMER_KEY` — Pesapal API 3.0 consumer key.
- `PESAPAL_CONSUMER_SECRET` — Pesapal API 3.0 consumer secret; keep encrypted/server-only.
- `PESAPAL_IPN_ID` — ID returned by registering `https://YOUR_DEPLOYMENT_HOST/api/pesapal/ipn` with Pesapal API 3.0.
- `PESAPAL_ENV` — `sandbox` until tested, then `live` with live merchant keys and a production IPN registration.
- `NEXT_PUBLIC_SITE_URL` — canonical HTTPS QuickDrop deployment URL.

The app supports wallet top-ups. Cash-outs/disbursements are deliberately not enabled: do not simulate them as Pesapal API 3.0 checkout payments. Add them only after the merchant's approved payout/disbursement method and reconciliation flow are confirmed.

Pesapal API 3.0 references:
- https://developer.pesapal.com/api/authentication/
- https://developer.pesapal.com/api/register-ipn/
- https://developer.pesapal.com/api/submit-order/
- https://developer.pesapal.com/api/transaction-status/
- https://developer.pesapal.com/guides/ipn/
