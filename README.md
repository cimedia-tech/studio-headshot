# StudioHeadshot AI

AI professional headshot generator with a strict identity-preservation protocol
(locks facial geometry so the output is unmistakably still you, just
re-clothed, re-lit, and re-staged). Pay-per-generation, no subscription.

## What changed in this branch (`feat/stripe-supabase-paygate`)

The original build required each visitor to bring their **own** Replicate API
token — that's fine for a personal tool, but it isn't sellable. This branch
turns it into a real product:

- Added a Stripe Checkout paygate (3 credit packs, no Stripe Dashboard setup
  required — prices are defined inline in `api/create-checkout-session.js`).
- Added a Supabase-backed credit ledger (`supabase/migration.sql`) so paid
  credits are tracked server-side and can't be replayed for extra free
  generations.
- Removed the client-supplied Replicate token entirely. The Replicate API
  token now lives **only** as a server env var and is never sent to the
  browser (added `api/poll-prediction.js` so status polling also happens
  server-side instead of the client polling Replicate directly with the
  secret token, which the old code did).
- Frontend: replaced the "Replicate Config" drawer with a credits pill +
  "Buy Credits" pricing modal, plus a "Try the free demo" link that still
  works with zero credits (uses the pre-rendered mock assets, no API cost).

## Local setup

```bash
npm install
```

Copy `.env.example` to `.env` and fill in:

| Variable | Where to get it |
|---|---|
| `REPLICATE_API_TOKEN` | [replicate.com/account/api-tokens](https://replicate.com/account/api-tokens) |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard → Developers → Webhooks (see below) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API |

Run the Supabase migration once (`supabase/migration.sql`) in your project's
SQL editor to create the `credit_ledger` table.

## Deploying (Vercel)

1. `vercel` or connect the repo in the Vercel dashboard.
2. Add the four env vars above in Vercel → Project → Settings → Environment
   Variables.
3. In Stripe → Developers → Webhooks, add an endpoint pointing to
   `https://<your-domain>/api/stripe-webhook` listening for
   `checkout.session.completed`. Copy the signing secret into
   `STRIPE_WEBHOOK_SECRET`.
4. Redeploy so the new env vars take effect.

## How the paygate works

1. User clicks a pricing card → `POST /api/create-checkout-session` creates a
   Stripe Checkout Session and redirects to Stripe's hosted page.
2. On success, Stripe redirects back to `/?session_id=...&paid=1`. The
   frontend stores that `session_id` in `localStorage`.
3. The Stripe webhook (or, as a fallback, `lib/credits.js` verifying directly
   against the Stripe API) records `{ stripe_session_id, credits_granted }`
   in Supabase.
4. Each click of "Upgrade Headshot" calls `/api/upgrade-headshot` with the
   stored `session_id`. The server atomically decrements one credit
   (optimistic-locked update — a replayed `session_id` can never yield more
   generations than were paid for) before calling Replicate.
5. The client polls `/api/poll-prediction`, never Replicate directly, so the
   server's Replicate token never reaches the browser.
