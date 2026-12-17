# Ting Plus setup (Stripe + Supabase)

Payments are built but switched off (`PAY_ON=false` in index.html). Until it is switched on, everything stays free.

**Free:** Single sounds, Sound-alike sounds, Long/short sounds, Numbers, Everyday words, in every language.
**Ting Plus:** Short phrases, Simple sentences, native speaker recordings, and any language marked `pro: true` (new languages and dialects).

## 1. Database (Supabase SQL Editor)
Run `supabase-payments.sql`. Put your own Ting sign-up email in the last statement first: that gives your account permanent free access.

## 2. Stripe
1. Create a Stripe account and finish activation (business details and bank account).
2. Products: create "Ting Plus" with two prices: monthly recurring, and one-time.
3. Create a Payment Link for each price. In each link's settings, under "After payment", choose "Don't show confirmation page" and redirect to `https://brianfinifter.github.io/ting/?paid=1`.
4. Settings > Billing > Customer portal: turn it on and copy the portal login link.

## 3. Webhook (Supabase Edge Function)
1. Supabase > Edge Functions > Deploy a new function > via editor. Name it `stripe-webhook`, paste `supabase/functions/stripe-webhook/index.ts`, and turn **Verify JWT off** for it.
2. Stripe > Developers > Webhooks > Add endpoint: `https://mmcpnrbpeaomsnjlhlye.supabase.co/functions/v1/stripe-webhook`, events `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy its signing secret.
3. Supabase > Edge Functions > Secrets: add `STRIPE_SECRET_KEY` (Stripe secret key) and `STRIPE_WEBHOOK_SECRET` (the signing secret). These secrets live only in Supabase. Never put them in the app or share them.

## 4. Switch on
Put the two Payment Link URLs and the portal link in `PAY` in index.html and set `PAY_ON=true`. Test first with Stripe's test mode links and test card 4242 4242 4242 4242.

## Limits to know
The paid drills' text ships inside the public page, so a determined person could read it from the source. Locks stop ordinary use, not copying. Native recordings can be fully protected later by moving them to a private Supabase Storage bucket that only Ting Plus accounts can read.
