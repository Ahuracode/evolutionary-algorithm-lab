// Billing (v6): plans, quotas, metering, Stripe Checkout + webhook.
// No real keys in repo: configure STRIPE_SECRET_KEY, STRIPE_PRICE_PRO,
// STRIPE_PRICE_TEAM, STRIPE_WEBHOOK_SECRET via environment.
import { createHmac, timingSafeEqual } from "node:crypto";
import { one, run } from "./db.mjs";

export const PLANS = {
  free: { name: "Free", priceUsd: 0, monthlyRuns: 50, seats: 2, apiKeys: 1 },
  pro: { name: "Pro", priceUsd: 29, monthlyRuns: 2000, seats: 10, apiKeys: 5 },
  team: { name: "Team", priceUsd: 99, monthlyRuns: 20000, seats: 100, apiKeys: 25 },
};
export const planOf = (org) => PLANS[org.plan] ?? PLANS.free;
export function usageThisMonth(db, orgId) {
  const row = one(db, `SELECT COALESCE(SUM(units),0) AS n FROM usage_events
    WHERE org_id=? AND at >= datetime('now','start of month')`, orgId);
  return Number(row.n);
}
export function checkQuota(db, org) {
  const used = usageThisMonth(db, org.id);
  const limit = planOf(org).monthlyRuns;
  return { used, limit, remaining: Math.max(0, limit - used), ok: used < limit };
}
export function meter(db, orgId, tool) {
  run(db, "INSERT INTO usage_events(org_id,tool) VALUES(?,?)", orgId, tool);
}
export function setPlan(db, orgId, plan, source = "manual", stripeSubId = null) {
  if (!PLANS[plan]) throw new Error(`unknown plan ${plan}`);
  run(db, "UPDATE orgs SET plan=? WHERE id=?", plan, orgId);
  run(db, `INSERT INTO subscriptions(org_id,plan,status,stripe_subscription_id,updated_at)
    VALUES(?,?, 'active', ?, datetime('now'))
    ON CONFLICT(org_id) DO UPDATE SET plan=excluded.plan, status='active',
      stripe_subscription_id=COALESCE(excluded.stripe_subscription_id, stripe_subscription_id),
      updated_at=datetime('now')`, orgId, plan, stripeSubId);
  return { plan, source };
}
export async function createCheckoutSession(env, org, plan, fetchImpl = fetch) {
  const price = plan === "pro" ? env.STRIPE_PRICE_PRO : env.STRIPE_PRICE_TEAM;
  if (!env.STRIPE_SECRET_KEY || !price)
    return { configured: false, error: "Stripe not configured: set STRIPE_SECRET_KEY and STRIPE_PRICE_PRO/STRIPE_PRICE_TEAM" };
  const base = env.APP_URL ?? "http://localhost:8787";
  const form = new URLSearchParams({
    mode: "subscription", "line_items[0][price]": price, "line_items[0][quantity]": "1",
    success_url: `${base}/?checkout=success`, cancel_url: `${base}/?checkout=cancel`,
    client_reference_id: String(org.id), "metadata[org_id]": String(org.id),
    "metadata[plan]": plan,
  });
  if (org.stripe_customer_id) form.set("customer", org.stripe_customer_id);
  const res = await fetchImpl("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const json = await res.json();
  if (!res.ok) return { configured: true, error: json?.error?.message ?? `Stripe ${res.status}` };
  return { configured: true, url: json.url, id: json.id };
}
export function verifyStripeSignature(rawBody, header, secret, toleranceSec = 300) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (!parts.t || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret)
    .update(`${parts.t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function handleStripeEvent(db, event) {
  const obj = event?.data?.object ?? {};
  if (event.type === "checkout.session.completed") {
    const orgId = Number(obj.metadata?.org_id ?? obj.client_reference_id);
    const plan = obj.metadata?.plan;
    if (orgId && PLANS[plan]) {
      if (obj.customer) run(db, "UPDATE orgs SET stripe_customer_id=? WHERE id=?", obj.customer, orgId);
      setPlan(db, orgId, plan, "stripe", obj.subscription ?? null);
      return { handled: true, orgId, plan };
    }
  }
  if (event.type === "customer.subscription.deleted") {
    const sub = one(db, "SELECT org_id FROM subscriptions WHERE stripe_subscription_id=?", obj.id);
    if (sub) { setPlan(db, sub.org_id, "free", "stripe-cancel"); return { handled: true, orgId: sub.org_id, plan: "free" }; }
  }
  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    const org = obj.customer ? one(db, "SELECT id FROM orgs WHERE stripe_customer_id=?", obj.customer) : null;
    if (org) run(db, `INSERT INTO invoices(org_id,amount_cents,currency,status,stripe_invoice_id,hosted_url)
      VALUES(?,?,?,?,?,?)`, org.id, obj.amount_paid ?? obj.amount_due ?? 0,
      obj.currency ?? "usd", event.type === "invoice.paid" ? "paid" : "failed",
      obj.id ?? null, obj.hosted_invoice_url ?? null);
    return { handled: Boolean(org) };
  }
  return { handled: false };
}
