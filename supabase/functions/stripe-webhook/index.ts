// Stripe -> Supabase: grants and removes Ting Plus.
// Secrets (Supabase > Edge Functions > Secrets): STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
// Deploy with "Verify JWT" turned OFF: Stripe signs its requests instead, and this code checks that signature.
import Stripe from "npm:stripe@23.2.0";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
const crypto = Stripe.createSubtleCryptoProvider();
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);
// Newer Stripe API versions keep the billing period on the subscription item.
const periodEnd = (sub: any) => iso(sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end);

async function current(userId: string) {
  const { data } = await db.from("entitlements").select("plan").eq("user_id", userId).maybeSingle();
  return data?.plan as string | undefined;
}

Deno.serve(async (req) => {
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body, req.headers.get("stripe-signature") ?? "", Deno.env.get("STRIPE_WEBHOOK_SECRET")!, undefined, crypto);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const userId = s.client_reference_id; // the app adds the Supabase user id to the payment link
    if (!userId) return new Response("No user on this checkout", { status: 200 });
    const had = await current(userId);
    if (had === "owner" || had === "lifetime") return new Response("Already unlocked");
    if (s.mode === "subscription" && s.subscription) {
      const sub = await stripe.subscriptions.retrieve(s.subscription as string);
      await db.from("entitlements").upsert({
        user_id: userId, plan: "monthly", status: sub.status, stripe_customer: s.customer as string,
        stripe_subscription: sub.id, current_period_end: periodEnd(sub), updated_at: new Date().toISOString(),
      });
    } else if (s.mode === "payment" && s.payment_status === "paid") {
      await db.from("entitlements").upsert({
        user_id: userId, plan: "lifetime", status: "active", stripe_customer: s.customer as string,
        stripe_subscription: null, current_period_end: null, updated_at: new Date().toISOString(),
      });
    }
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    await db.from("entitlements")
      .update({ status: event.type.endsWith("deleted") ? "canceled" : sub.status, current_period_end: periodEnd(sub), updated_at: new Date().toISOString() })
      .eq("stripe_subscription", sub.id).eq("plan", "monthly"); // never touches lifetime or owner access
  }

  return new Response("ok");
});
