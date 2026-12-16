import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createApp } from "../server/app.mjs";
import { openDb } from "../server/db.mjs";
import { hashPassword } from "../server/auth.mjs";
import { run } from "../server/db.mjs";
import { SAMPLE_PRICING } from "../dist/company.js";

async function boot(env = {}) {
  const db = openDb(":memory:");
  const { server } = createApp({ JWT_SECRET: "test-secret", ...env }, { db });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, { method = "GET", body, cookie, csrf, headers = {} } = {}) => {
    const res = await fetch(base + path, { method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}),
        ...(csrf ? { "x-csrf-token": csrf } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => ({})),
      cookie: res.headers.get("set-cookie") ?? "" };
  };
  const registerLogin = async (email, orgName) => {
    const reg = await call("/api/v1/auth/register", { method: "POST",
      body: { email, password: "password-123", orgName } });
    assert.equal(reg.status, 201, JSON.stringify(reg.json));
    const login = await call("/api/v1/auth/login", { method: "POST",
      body: { email, password: "password-123" } });
    assert.equal(login.status, 200);
    const cookie = login.cookie.split(",").map((c) => c.split(";")[0].trim()).join("; ");
    return { reg, login, cookie, csrf: login.json.csrf, user: login.json.user };
  };
  return { db, server, base, call, registerLogin,
    close: () => new Promise((r) => server.close(r)) };
}

test("auth: register, verify, login, me, wrong password, CSRF", async () => {
  const a = await boot();
  try {
    const { reg, cookie, csrf, user } = await a.registerLogin("a@co.example", "Co A");
    assert.ok(reg.json.devToken);
    const verify = await a.call("/api/v1/auth/verify", { method: "POST", body: { token: reg.json.devToken } });
    assert.equal(verify.status, 200);
    const me = await a.call("/api/v1/me", { cookie });
    assert.equal(me.json.user.emailVerified, true);
    assert.equal(me.json.quota.limit, 50);
    const bad = await a.call("/api/v1/auth/login", { method: "POST",
      body: { email: "a@co.example", password: "wrong-password" } });
    assert.equal(bad.status, 401);
    const noCsrf = await a.call("/api/v1/org/api-keys", { method: "POST", cookie, body: { name: "x" } });
    assert.equal(noCsrf.status, 403);
    const withCsrf = await a.call("/api/v1/org/api-keys", { method: "POST", cookie, csrf, body: { name: "x" } });
    assert.equal(withCsrf.status, 201);
    assert.match(withCsrf.json.key, /^eal_live_/);
    assert.equal(user.role, "admin");
  } finally { await a.close(); }
});

test("tenant isolation: members, keys, audit never cross orgs", async () => {
  const a = await boot();
  try {
    const A = await a.registerLogin("a@co.example", "Co A");
    const B = await a.registerLogin("b@co.example", "Co B");
    const addB = await a.call("/api/v1/org/members", { method: "POST", cookie: B.cookie, csrf: B.csrf,
      body: { email: "worker@b.example", password: "password-123", role: "viewer" } });
    assert.equal(addB.status, 201);
    const membersA = await a.call("/api/v1/org/members", { cookie: A.cookie });
    assert.equal(membersA.json.members.length, 1);
    const patchCross = await a.call(`/api/v1/org/members/${addB.json.id}`,
      { method: "PATCH", cookie: A.cookie, csrf: A.csrf, body: { role: "admin" } });
    assert.equal(patchCross.status, 404);
    const delCross = await a.call(`/api/v1/org/members/${addB.json.id}`,
      { method: "DELETE", cookie: A.cookie, csrf: A.csrf });
    assert.equal(delCross.status, 404);
    const auditA = await a.call("/api/v1/org/audit", { cookie: A.cookie });
    assert.ok(auditA.json.entries.every((e) => !String(e.detail).includes("b.example")));
  } finally { await a.close(); }
});

test("roles: viewer cannot run, manager can, quota + metering enforced", async () => {
  const a = await boot();
  try {
    const A = await a.registerLogin("a@co.example", "Co A");
    await a.call("/api/v1/org/members", { method: "POST", cookie: A.cookie, csrf: A.csrf,
      body: { email: "v@co.example", password: "password-123", role: "viewer" } });
    const vLogin = await a.call("/api/v1/auth/login", { method: "POST",
      body: { email: "v@co.example", password: "password-123" } });
    const vCookie = vLogin.cookie.split(",").map((c) => c.split(";")[0].trim()).join("; ");
    const denied = await a.call("/api/v1/optimize/pricing", { method: "POST",
      cookie: vCookie, csrf: vLogin.json.csrf, body: { products: SAMPLE_PRICING } });
    assert.equal(denied.status, 403);
    const ok = await a.call("/api/v1/optimize/pricing", { method: "POST",
      cookie: A.cookie, csrf: A.csrf, body: { products: SAMPLE_PRICING, generations: 30 } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    const usage = await a.call("/api/v1/org/usage", { cookie: A.cookie });
    assert.equal(usage.json.quota.used, 1);
    // exhaust free quota directly, then expect 402
    for (let i = 0; i < 49; i++)
      run(a.db, "INSERT INTO usage_events(org_id,tool) VALUES(?, 'pricing')", A.user.orgId);
    const over = await a.call("/api/v1/optimize/pricing", { method: "POST",
      cookie: A.cookie, csrf: A.csrf, body: { products: SAMPLE_PRICING } });
    assert.equal(over.status, 402);
  } finally { await a.close(); }
});

test("api key auth runs optimisation and revocation blocks it", async () => {
  const a = await boot();
  try {
    const A = await a.registerLogin("a@co.example", "Co A");
    const key = await a.call("/api/v1/org/api-keys", { method: "POST",
      cookie: A.cookie, csrf: A.csrf, body: { name: "ci" } });
    const runRes = await a.call("/api/v1/optimize/pricing", { method: "POST",
      headers: { "x-api-key": key.json.key }, body: { products: SAMPLE_PRICING, generations: 30 } });
    assert.equal(runRes.status, 200);
    await a.call(`/api/v1/org/api-keys/${key.json.id}`, { method: "DELETE", cookie: A.cookie, csrf: A.csrf });
    const blocked = await a.call("/api/v1/optimize/pricing", { method: "POST",
      headers: { "x-api-key": key.json.key }, body: { products: SAMPLE_PRICING } });
    assert.equal(blocked.status, 401);
  } finally { await a.close(); }
});

test("billing: checkout unconfigured is honest 501; webhook upgrades plan", async () => {
  const a = await boot({ STRIPE_WEBHOOK_SECRET: "whsec_test" });
  try {
    const A = await a.registerLogin("a@co.example", "Co A");
    const checkout = await a.call("/api/v1/billing/checkout", { method: "POST",
      cookie: A.cookie, csrf: A.csrf, body: { plan: "pro" } });
    assert.equal(checkout.status, 501);
    assert.match(checkout.json.error, /Stripe not configured/);
    const event = JSON.stringify({ type: "checkout.session.completed",
      data: { object: { customer: "cus_1", subscription: "sub_1",
        metadata: { org_id: String(A.user.orgId), plan: "pro" } } } });
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", "whsec_test").update(`${t}.${event}`).digest("hex");
    const hook = await fetch(a.base + "/api/v1/billing/webhook", { method: "POST",
      headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${sig}` },
      body: event });
    assert.equal(hook.status, 200);
    const me = await a.call("/api/v1/me", { cookie: A.cookie });
    assert.equal(me.json.user.plan, "pro");
    assert.equal(me.json.quota.limit, 2000);
    const badHook = await fetch(a.base + "/api/v1/billing/webhook", { method: "POST",
      headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=deadbeef` },
      body: event });
    assert.equal(badHook.status, 400);
  } finally { await a.close(); }
});

test("password reset flow and platform admin overview", async () => {
  const a = await boot();
  try {
    const A = await a.registerLogin("a@co.example", "Co A");
    const forgot = await a.call("/api/v1/auth/forgot", { method: "POST", body: { email: "a@co.example" } });
    assert.ok(forgot.json.devToken);
    const reset = await a.call("/api/v1/auth/reset", { method: "POST",
      body: { token: forgot.json.devToken, password: "new-password-456" } });
    assert.equal(reset.status, 200);
    const relogin = await a.call("/api/v1/auth/login", { method: "POST",
      body: { email: "a@co.example", password: "new-password-456" } });
    assert.equal(relogin.status, 200);
    const cookie2 = relogin.cookie.split(",").map((c) => c.split(";")[0].trim()).join("; ");
    const denied = await a.call("/api/v1/admin/overview", { cookie: cookie2 });
    assert.equal(denied.status, 403);
    run(a.db, "UPDATE users SET is_platform_admin=1 WHERE id=?", A.user.id);
    const overview = await a.call("/api/v1/admin/overview", { cookie: cookie2 });
    assert.equal(overview.status, 200);
    assert.equal(overview.json.totals.orgs, 1);
    assert.ok(hashPassword("x").startsWith("scrypt$"));
  } finally { await a.close(); }
});
