// Commercial app server (v6): auth, tenants, billing, admin, optimisation
// API, landing/app static hosting. Zero dependencies, Node >=22.5.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { openDb, one, all, run, audit } from "./db.mjs";
import { hashPassword, verifyPassword, sha256, newToken, newApiKey,
  signJwt, verifyJwt, ROLES, canRun, isAdmin } from "./auth.mjs";
import { PLANS, planOf, checkQuota, meter, setPlan, createCheckoutSession,
  verifyStripeSignature, handleStripeEvent } from "./billing.mjs";
import { sendMail } from "./mail.mjs";
import { ApiHandler, openApiSpec, API_EXAMPLES } from "../dist/api.js";

const TOOLS = Object.keys(API_EXAMPLES);
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".md": "text/plain; charset=utf-8" };

export function createApp(env = process.env, opts = {}) {
  const db = opts.db ?? openDb(env.DATABASE_PATH ?? "data/app.db");
  const root = opts.root ?? process.cwd();
  const secret = env.JWT_SECRET ?? "dev-only-change-me";
  if (!env.JWT_SECRET && env.NODE_ENV === "production")
    console.error(JSON.stringify({ level: "warn", msg: "JWT_SECRET not set in production" }));
  const log = (level, msg, extra = {}) =>
    console.log(JSON.stringify({ level, msg, at: new Date().toISOString(), ...extra }));
  const rate = new Map();
  const rateOk = (key, limit, windowMs = 60000) => {
    const now = Date.now();
    const hits = (rate.get(key) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= limit) { rate.set(key, hits); return false; }
    hits.push(now); rate.set(key, hits); return true;
  };
  // Optimisation engine reuse: internal handler with a sentinel key.
  const engine = new ApiHandler({ apiKeys: ["__internal__"], rateLimitPerMinute: 100000 });

  const send = (res, status, body, headers = {}) => {
    const isJson = typeof body === "object";
    res.writeHead(status, {
      "content-type": isJson ? "application/json; charset=utf-8" : (headers["content-type"] ?? "text/html; charset=utf-8"),
      "x-content-type-options": "nosniff", "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
      "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
      "access-control-allow-origin": env.CORS_ORIGIN ?? "null",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type, authorization, x-api-key, x-csrf-token",
      "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
      ...headers,
    });
    res.end(isJson ? JSON.stringify(body) : body);
  };
  const err = (res, status, message) => send(res, status, { error: message });
  const cookies = (req) => Object.fromEntries((req.headers.cookie ?? "")
    .split(";").map((s) => s.trim().split("=").map(decodeURIComponent)).filter((p) => p[0]));
  const cookieFlags = `HttpOnly; Path=/; SameSite=Lax${env.NODE_ENV === "production" ? "; Secure" : ""}`;

  function currentUser(req) {
    const jar = cookies(req);
    if (jar.session) {
      const row = one(db, `SELECT u.*, o.name AS org_name, o.plan FROM sessions s
        JOIN users u ON u.id=s.user_id JOIN orgs o ON o.id=u.org_id
        WHERE s.token_hash=? AND s.expires_at>?`, sha256(jar.session), Date.now());
      if (row) return { ...row, via: "session" };
    }
    const auth = req.headers.authorization ?? "";
    if (auth.startsWith("Bearer ")) {
      const claims = verifyJwt(auth.slice(7), secret);
      if (claims?.sub) {
        const row = one(db, `SELECT u.*, o.name AS org_name, o.plan FROM users u
          JOIN orgs o ON o.id=u.org_id WHERE u.id=?`, claims.sub);
        if (row) return { ...row, via: "jwt" };
      }
    }
    return null;
  }
  function apiKeyOrg(req) {
    const key = req.headers["x-api-key"];
    if (!key) return null;
    const row = one(db, `SELECT k.id AS key_id, o.* FROM api_keys k
      JOIN orgs o ON o.id=k.org_id WHERE k.key_hash=? AND k.revoked=0`, sha256(key));
    if (row) run(db, "UPDATE api_keys SET last_used_at=datetime('now') WHERE id=?", row.key_id);
    return row ?? null;
  }
  const csrfOk = (req, user) => user.via !== "session" ||
    (req.headers["x-csrf-token"] && req.headers["x-csrf-token"] === cookies(req).csrf);
  const publicUser = (u) => ({ id: u.id, email: u.email, role: u.role,
    orgId: u.org_id, orgName: u.org_name, plan: u.plan,
    emailVerified: Boolean(u.email_verified), platformAdmin: Boolean(u.is_platform_admin) });

  async function issueToken(user, kind, ttlMs) {
    const token = newToken();
    run(db, "INSERT INTO auth_tokens(user_id,kind,token_hash,expires_at) VALUES(?,?,?,?)",
      user.id, kind, sha256(token), Date.now() + ttlMs);
    const link = `${env.APP_URL ?? "http://localhost:8787"}/?${kind}=${token}`;
    const mail = await sendMail(env, { to: user.email,
      subject: kind === "verify" ? "Verify your email — EvoOpt" : "Reset your password — EvoOpt",
      text: `Open this link: ${link}\nIf you did not request it, ignore this email.` }, () => {});
    return env.NODE_ENV === "production" ? { mail } : { mail, devToken: token, devLink: link };
  }

  const server = createServer(async (req, res) => {
    const started = Date.now();
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const path = url.pathname.replace(/\/$/, "") || "/";
      const method = req.method ?? "GET";
      if (method === "OPTIONS") return send(res, 204, "");
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 2_000_000) return err(res, 413, "body too large");
      }
      let body = {};
      if (raw && (req.headers["content-type"] ?? "").includes("application/json")) {
        try { body = JSON.parse(raw); } catch { return err(res, 400, "invalid JSON"); }
      }
      const ip = req.socket.remoteAddress ?? "?";
      const done = (status) => log("info", "request", { method, path, status, ms: Date.now() - started });

      // ---- health / meta
      if (path === "/healthz") { done(200); return send(res, 200, { ok: true, version: "6.0.0" }); }
      if (path === "/readyz") {
        try { one(db, "SELECT 1 AS ok"); done(200); return send(res, 200, { ok: true, db: "sqlite" }); }
        catch { return err(res, 503, "database not ready"); }
      }
      if (path === "/api/v1/health") return send(res, 200, { ok: true, version: "6.0.0", tools: TOOLS });
      if (path === "/api/v1/openapi.json") return send(res, 200, openApiSpec());
      if (path === "/api/v1/plans") return send(res, 200, { plans: PLANS });

      // ---- Stripe webhook (raw body, signature verified)
      if (path === "/api/v1/billing/webhook" && method === "POST") {
        if (!verifyStripeSignature(raw, req.headers["stripe-signature"], env.STRIPE_WEBHOOK_SECRET))
          return err(res, 400, "invalid signature");
        const result = handleStripeEvent(db, JSON.parse(raw || "{}"));
        audit(db, result.orgId ?? null, null, "billing.webhook", JSON.stringify(result));
        return send(res, 200, { received: true, ...result });
      }

      // ---- auth
      if (path === "/api/v1/auth/register" && method === "POST") {
        if (!rateOk(`reg:${ip}`, 10)) return err(res, 429, "rate limit exceeded");
        const { email, password, orgName } = body;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email ?? "")) return err(res, 400, "valid email required");
        if (String(password ?? "").length < 8) return err(res, 400, "password must be at least 8 characters");
        if (one(db, "SELECT id FROM users WHERE email=?", email.toLowerCase()))
          return err(res, 409, "email already registered");
        const org = run(db, "INSERT INTO orgs(name,plan) VALUES(?,'free')",
          String(orgName || email.split("@")[0]).slice(0, 80));
        const user = run(db, `INSERT INTO users(org_id,email,password_hash,role)
          VALUES(?,?,?,'admin')`, Number(org.lastInsertRowid), email.toLowerCase(), hashPassword(password));
        setPlan(db, Number(org.lastInsertRowid), "free", "register");
        audit(db, Number(org.lastInsertRowid), Number(user.lastInsertRowid), "auth.register", email);
        const verify = await issueToken({ id: Number(user.lastInsertRowid), email: email.toLowerCase() }, "verify", 86400000);
        return send(res, 201, { ok: true, orgId: Number(org.lastInsertRowid), ...verify });
      }
      if (path === "/api/v1/auth/login" && method === "POST") {
        if (!rateOk(`login:${ip}`, 20)) return err(res, 429, "rate limit exceeded");
        const user = one(db, `SELECT u.*, o.name AS org_name, o.plan FROM users u
          JOIN orgs o ON o.id=u.org_id WHERE u.email=?`, String(body.email ?? "").toLowerCase());
        if (!user || !verifyPassword(String(body.password ?? ""), user.password_hash))
          return err(res, 401, "invalid email or password");
        const token = newToken();
        run(db, "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
          sha256(token), user.id, Date.now() + 7 * 86400000);
        const csrf = newToken(16);
        audit(db, user.org_id, user.id, "auth.login", user.email);
        return send(res, 200, { ok: true, user: publicUser(user),
          jwt: signJwt({ sub: user.id, org: user.org_id, role: user.role }, secret), csrf },
          { "set-cookie": [`session=${token}; ${cookieFlags}; Max-Age=604800`,
            `csrf=${csrf}; Path=/; SameSite=Lax${env.NODE_ENV === "production" ? "; Secure" : ""}`] });
      }
      if (path === "/api/v1/auth/logout" && method === "POST") {
        const jar = cookies(req);
        if (jar.session) run(db, "DELETE FROM sessions WHERE token_hash=?", sha256(jar.session));
        return send(res, 200, { ok: true },
          { "set-cookie": [`session=; ${cookieFlags}; Max-Age=0`, "csrf=; Path=/; Max-Age=0"] });
      }
      if (path === "/api/v1/auth/verify" && method === "POST") {
        const row = one(db, `SELECT * FROM auth_tokens WHERE token_hash=? AND kind='verify'
          AND used=0 AND expires_at>?`, sha256(String(body.token ?? "")), Date.now());
        if (!row) return err(res, 400, "invalid or expired token");
        run(db, "UPDATE auth_tokens SET used=1 WHERE id=?", row.id);
        run(db, "UPDATE users SET email_verified=1 WHERE id=?", row.user_id);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/v1/auth/forgot" && method === "POST") {
        const user = one(db, "SELECT * FROM users WHERE email=?", String(body.email ?? "").toLowerCase());
        const extra = user ? await issueToken(user, "reset", 3600000) : {};
        return send(res, 200, { ok: true, ...extra }); // no account enumeration in prod
      }
      if (path === "/api/v1/auth/reset" && method === "POST") {
        if (String(body.password ?? "").length < 8) return err(res, 400, "password must be at least 8 characters");
        const row = one(db, `SELECT * FROM auth_tokens WHERE token_hash=? AND kind='reset'
          AND used=0 AND expires_at>?`, sha256(String(body.token ?? "")), Date.now());
        if (!row) return err(res, 400, "invalid or expired token");
        run(db, "UPDATE auth_tokens SET used=1 WHERE id=?", row.id);
        run(db, "UPDATE users SET password_hash=? WHERE id=?", hashPassword(body.password), row.user_id);
        run(db, "DELETE FROM sessions WHERE user_id=?", row.user_id);
        return send(res, 200, { ok: true });
      }

      const user = currentUser(req);
      const needUser = () => { if (!user) err(res, 401, "login required"); return user; };
      const needCsrf = () => { if (!csrfOk(req, user)) err(res, 403, "CSRF token missing or invalid"); return csrfOk(req, user); };

      if (path === "/api/v1/me" && method === "GET") {
        if (!needUser()) return;
        const org = one(db, "SELECT * FROM orgs WHERE id=?", user.org_id);
        return send(res, 200, { user: publicUser(user), quota: checkQuota(db, org), plan: planOf(org) });
      }

      // ---- org members (tenant-scoped, admin manages)
      if (path === "/api/v1/org/members" && method === "GET") {
        if (!needUser()) return;
        return send(res, 200, { members: all(db,
          "SELECT id,email,role,email_verified,created_at FROM users WHERE org_id=? ORDER BY id", user.org_id) });
      }
      if (path === "/api/v1/org/members" && method === "POST") {
        if (!needUser() || !needCsrf()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        const org = one(db, "SELECT * FROM orgs WHERE id=?", user.org_id);
        const seats = one(db, "SELECT COUNT(*) AS n FROM users WHERE org_id=?", user.org_id).n;
        if (seats >= planOf(org).seats) return err(res, 402, "seat limit reached for plan; upgrade required");
        if (!ROLES.includes(body.role)) return err(res, 400, "role must be admin|manager|viewer");
        if (String(body.password ?? "").length < 8) return err(res, 400, "password must be at least 8 characters");
        if (one(db, "SELECT id FROM users WHERE email=?", String(body.email ?? "").toLowerCase()))
          return err(res, 409, "email already registered");
        const created = run(db, "INSERT INTO users(org_id,email,password_hash,role) VALUES(?,?,?,?)",
          user.org_id, String(body.email).toLowerCase(), hashPassword(body.password), body.role);
        audit(db, user.org_id, user.id, "org.member.add", body.email);
        return send(res, 201, { ok: true, id: Number(created.lastInsertRowid) });
      }
      const memberMatch = path.match(/^\/api\/v1\/org\/members\/(\d+)$/);
      if (memberMatch && method === "PATCH") {
        if (!needUser() || !needCsrf()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        if (!ROLES.includes(body.role)) return err(res, 400, "invalid role");
        const target = one(db, "SELECT * FROM users WHERE id=? AND org_id=?", Number(memberMatch[1]), user.org_id);
        if (!target) return err(res, 404, "member not found in your organisation");
        run(db, "UPDATE users SET role=? WHERE id=?", body.role, target.id);
        audit(db, user.org_id, user.id, "org.member.role", `${target.email} -> ${body.role}`);
        return send(res, 200, { ok: true });
      }
      if (memberMatch && method === "DELETE") {
        if (!needUser() || !needCsrf()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        const target = one(db, "SELECT * FROM users WHERE id=? AND org_id=?", Number(memberMatch[1]), user.org_id);
        if (!target) return err(res, 404, "member not found in your organisation");
        if (target.id === user.id) return err(res, 400, "cannot remove yourself");
        run(db, "DELETE FROM sessions WHERE user_id=?", target.id);
        run(db, "DELETE FROM users WHERE id=?", target.id);
        audit(db, user.org_id, user.id, "org.member.remove", target.email);
        return send(res, 200, { ok: true });
      }

      // ---- API keys
      if (path === "/api/v1/org/api-keys" && method === "GET") {
        if (!needUser()) return;
        return send(res, 200, { keys: all(db,
          "SELECT id,name,revoked,created_at,last_used_at FROM api_keys WHERE org_id=? ORDER BY id", user.org_id) });
      }
      if (path === "/api/v1/org/api-keys" && method === "POST") {
        if (!needUser() || !needCsrf()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        const org = one(db, "SELECT * FROM orgs WHERE id=?", user.org_id);
        const active = one(db, "SELECT COUNT(*) AS n FROM api_keys WHERE org_id=? AND revoked=0", user.org_id).n;
        if (active >= planOf(org).apiKeys) return err(res, 402, "API key limit reached for plan; upgrade required");
        const key = newApiKey();
        const created = run(db, "INSERT INTO api_keys(org_id,name,key_hash) VALUES(?,?,?)",
          user.org_id, String(body.name || "default").slice(0, 60), sha256(key));
        audit(db, user.org_id, user.id, "org.apikey.create", body.name || "default");
        return send(res, 201, { ok: true, id: Number(created.lastInsertRowid), key,
          note: "shown once; stored hashed" });
      }
      const keyMatch = path.match(/^\/api\/v1\/org\/api-keys\/(\d+)$/);
      if (keyMatch && method === "DELETE") {
        if (!needUser() || !needCsrf()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        const target = one(db, "SELECT * FROM api_keys WHERE id=? AND org_id=?", Number(keyMatch[1]), user.org_id);
        if (!target) return err(res, 404, "key not found in your organisation");
        run(db, "UPDATE api_keys SET revoked=1 WHERE id=?", target.id);
        audit(db, user.org_id, user.id, "org.apikey.revoke", target.name);
        return send(res, 200, { ok: true });
      }

      // ---- usage / audit / invoices (tenant-scoped)
      if (path === "/api/v1/org/usage" && method === "GET") {
        if (!needUser()) return;
        const org = one(db, "SELECT * FROM orgs WHERE id=?", user.org_id);
        return send(res, 200, { quota: checkQuota(db, org),
          byTool: all(db, `SELECT tool, SUM(units) AS runs FROM usage_events
            WHERE org_id=? AND at>=datetime('now','start of month') GROUP BY tool`, user.org_id) });
      }
      if (path === "/api/v1/org/audit" && method === "GET") {
        if (!needUser()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        return send(res, 200, { entries: all(db,
          "SELECT id,user_id,action,detail,at FROM audit_log WHERE org_id=? ORDER BY id DESC LIMIT 200", user.org_id) });
      }
      if (path === "/api/v1/org/invoices" && method === "GET") {
        if (!needUser()) return;
        return send(res, 200, { invoices: all(db,
          "SELECT * FROM invoices WHERE org_id=? ORDER BY id DESC", user.org_id),
          note: "populated by Stripe webhooks once billing is configured" });
      }

      // ---- billing actions
      if (path === "/api/v1/billing/checkout" && method === "POST") {
        if (!needUser() || !needCsrf()) return;
        if (!isAdmin(user.role)) return err(res, 403, "admin role required");
        if (!["pro", "team"].includes(body.plan)) return err(res, 400, "plan must be pro|team");
        const org = one(db, "SELECT * FROM orgs WHERE id=?", user.org_id);
        const result = await createCheckoutSession(env, org, body.plan, opts.fetchImpl ?? fetch);
        if (!result.configured) return send(res, 501, { error: result.error, configured: false });
        if (result.error) return err(res, 502, result.error);
        audit(db, user.org_id, user.id, "billing.checkout", body.plan);
        return send(res, 200, { ok: true, url: result.url });
      }
      if (path === "/api/v1/billing/plan" && method === "POST") {
        // Manual upgrade/downgrade: platform admin only (e.g. invoiced offline).
        if (!needUser() || !needCsrf()) return;
        if (!user.is_platform_admin) return err(res, 403, "platform admin required; use Stripe checkout");
        if (!PLANS[body.plan]) return err(res, 400, "unknown plan");
        setPlan(db, user.org_id, body.plan, "manual-platform-admin");
        audit(db, user.org_id, user.id, "billing.plan.manual", body.plan);
        return send(res, 200, { ok: true, plan: body.plan });
      }

      // ---- platform admin panel API
      if (path.startsWith("/api/v1/admin/")) {
        if (!needUser()) return;
        if (!user.is_platform_admin) return err(res, 403, "platform admin required");
        if (path === "/api/v1/admin/overview" && method === "GET") {
          return send(res, 200, {
            orgs: all(db, `SELECT o.*, (SELECT COUNT(*) FROM users u WHERE u.org_id=o.id) AS seats,
              (SELECT COALESCE(SUM(units),0) FROM usage_events e WHERE e.org_id=o.id
                AND e.at>=datetime('now','start of month')) AS runs_this_month
              FROM orgs o ORDER BY o.id`),
            users: all(db, "SELECT id,org_id,email,role,email_verified,is_platform_admin,created_at FROM users ORDER BY id"),
            totals: { orgs: one(db, "SELECT COUNT(*) n FROM orgs").n,
              users: one(db, "SELECT COUNT(*) n FROM users").n,
              runs: one(db, "SELECT COALESCE(SUM(units),0) n FROM usage_events").n },
          });
        }
        const orgPlan = path.match(/^\/api\/v1\/admin\/orgs\/(\d+)\/plan$/);
        if (orgPlan && method === "POST") {
          if (!needCsrf()) return;
          if (!PLANS[body.plan]) return err(res, 400, "unknown plan");
          setPlan(db, Number(orgPlan[1]), body.plan, "platform-admin");
          audit(db, Number(orgPlan[1]), user.id, "admin.org.plan", body.plan);
          return send(res, 200, { ok: true });
        }
        return err(res, 404, "unknown admin route");
      }

      // ---- optimisation tools (session/JWT with role, or API key)
      const toolMatch = path.match(/^\/api\/v1\/optimize\/([\w-]+)$/);
      if (toolMatch && method === "POST") {
        const tool = toolMatch[1];
        if (!TOOLS.includes(tool)) return err(res, 404, `unknown tool ${tool}`);
        let org = null, actor = null;
        if (user) {
          if (!needCsrf()) return;
          if (!canRun(user.role)) return err(res, 403, "viewer role cannot run optimisations");
          org = one(db, "SELECT * FROM orgs WHERE id=?", user.org_id);
          actor = user.email;
        } else {
          org = apiKeyOrg(req);
          if (!org) return err(res, 401, "login or valid x-api-key required");
          actor = "api-key";
        }
        if (!rateOk(`org:${org.id}`, Number(env.RATE_LIMIT ?? 120)))
          return err(res, 429, "rate limit exceeded");
        const quota = checkQuota(db, org);
        if (!quota.ok) return send(res, 402, { error: "monthly run quota exceeded; upgrade plan", quota });
        const result = engine.handle({ method: "POST", path, headers: { "x-api-key": "__internal__" }, body });
        if (result.status === 200) {
          meter(db, org.id, tool);
          audit(db, org.id, user?.id ?? null, `optimize.${tool}`, actor);
        }
        return send(res, result.status, result.json);
      }

      if (path.startsWith("/api/")) return err(res, 404, `no route ${method} ${path}`);

      // ---- static: landing, lab app, admin
      const file = path === "/" ? "landing.html"
        : path === "/app" ? "index.html"
        : path === "/admin" ? "admin.html"
        : normalize(path).replace(/^\/+/, "");
      if (file.includes("..") || file.startsWith("server") || file.startsWith("data")
        || file.startsWith(".git") || file.endsWith(".db"))
        return err(res, 404, "not found");
      try {
        const data = await readFile(join(root, file));
        return send(res, 200, data.toString(), { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
      } catch { return err(res, 404, "not found"); }
    } catch (e) {
      log("error", "unhandled", { error: String(e?.stack ?? e) });
      return err(res, 500, "internal error");
    }
  });
  return { server, db };
}
