// Auth (v6): scrypt password hashing, hashed session tokens, HS256 JWT,
// hashed API keys — all node:crypto, zero dependencies.
import { randomBytes, scryptSync, timingSafeEqual, createHash, createHmac } from "node:crypto";

export const hashPassword = (pw) => {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
};
export function verifyPassword(pw, stored) {
  const [, salt, hash] = String(stored).split("$");
  if (!salt || !hash) return false;
  const got = scryptSync(pw, salt, 64);
  const want = Buffer.from(hash, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}
export const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const newApiKey = () => `eal_live_${randomBytes(24).toString("base64url")}`;

const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export function signJwt(payload, secret, ttlSec = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + ttlSec };
  const head = b64u({ alg: "HS256", typ: "JWT" });
  const data = `${head}.${b64u(body)}`;
  const sig = createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}
export function verifyJwt(token, secret) {
  const parts = String(token).split(".");
  if (parts.length !== 3) return null;
  const data = `${parts[0]}.${parts[1]}`;
  const sig = createHmac("sha256", secret).update(data).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(parts[2]);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const body = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return body.exp > Math.floor(Date.now() / 1000) ? body : null;
  } catch { return null; }
}
export const ROLES = ["admin", "manager", "viewer"];
export const canRun = (role) => role === "admin" || role === "manager";
export const isAdmin = (role) => role === "admin";
