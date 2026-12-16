#!/usr/bin/env node
/** Seed demo org + platform admin. Env: DEMO_EMAIL, DEMO_PASSWORD.
 *  Default demo@evoopt.example / demo-password-123 — CHANGE before real use. */
import { openDb, one, run } from "../server/db.mjs";
import { hashPassword } from "../server/auth.mjs";
import { setPlan } from "../server/billing.mjs";
const db = openDb(process.env.DATABASE_PATH ?? "data/app.db");
const email = (process.env.DEMO_EMAIL ?? "demo@evoopt.example").toLowerCase();
const password = process.env.DEMO_PASSWORD ?? "demo-password-123";
if (one(db, "SELECT id FROM users WHERE email=?", email)) {
  console.log("demo user already exists:", email); process.exit(0);
}
const org = run(db, "INSERT INTO orgs(name,plan) VALUES('Demo Company','pro')");
const orgId = Number(org.lastInsertRowid);
run(db, `INSERT INTO users(org_id,email,password_hash,role,email_verified,is_platform_admin)
  VALUES(?,?,?,'admin',1,1)`, orgId, email, hashPassword(password));
run(db, `INSERT INTO users(org_id,email,password_hash,role,email_verified)
  VALUES(?,?,?,'viewer',1)`, orgId, "viewer@evoopt.example", hashPassword(password));
setPlan(db, orgId, "pro", "seed");
console.log(`seeded org ${orgId} plan=pro admin=${email} viewer=viewer@evoopt.example`);
console.log("WARNING: demo credentials — change DEMO_PASSWORD before any real deployment.");
