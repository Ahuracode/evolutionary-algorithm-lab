import {
  optimizeSchedule, optimizeDelivery, optimizeMarketing, optimizeProduction,
  SAMPLE_EMPLOYEES, SAMPLE_STOPS, SAMPLE_FLEET, SAMPLE_CHANNELS, SAMPLE_BUDGET,
  SAMPLE_PRODUCTS, SAMPLE_CAPACITY, DEFAULT_DEMAND,
} from "./business.js";
import {
  optimizePricing, optimizeWarehouse, optimizeJobSchedule,
  SAMPLE_PRICING, SAMPLE_SKUS, SAMPLE_WAREHOUSE, SAMPLE_JOBS,
  appendAudit, type AuditEntry,
} from "./company.js";

/**
 * REST API (v5): a pure request handler so the same code runs in Node
 * (server.mjs), serverless functions and the in-browser playground.
 * Demo API-key auth + per-key rate limiting + audit log. For production
 * put real auth (OAuth/JWT), TLS and a database behind this handler —
 * see docs/COMPANY.md "Production hardening".
 */

export interface ApiRequest {
  method: string; path: string;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}
export interface ApiResponse { status: number; json: unknown; }
export interface ApiConfig {
  apiKeys: string[]; rateLimitPerMinute?: number; now?: () => number;
}

export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private limit: number, private windowMs = 60_000) {}
  allow(key: string, now: number): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.limit) { this.hits.set(key, recent); return false; }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}

const MAX_ITEMS = 500;
function needArray(body: Record<string, unknown>, key: string): unknown[] {
  const v = body[key];
  if (!Array.isArray(v) || !v.length) throw new Error(`"${key}" must be a non-empty array`);
  if (v.length > MAX_ITEMS) throw new Error(`"${key}" exceeds ${MAX_ITEMS} items`);
  return v;
}
function optNum(body: Record<string, unknown>, key: string, fallback: number): number {
  const v = body[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
function opts(body: Record<string, unknown>) {
  return { seed: optNum(body, "seed", 42),
    generations: Math.min(600, Math.max(10, optNum(body, "generations", 220))) };
}

const ROUTES: Record<string, (body: Record<string, unknown>) => unknown> = {
  "POST /api/v1/optimize/schedule": (b) => optimizeSchedule(
    needArray(b, "employees") as never,
    (b.demand as never) ?? DEFAULT_DEMAND, opts(b)),
  "POST /api/v1/optimize/delivery": (b) => optimizeDelivery(
    needArray(b, "stops") as never, (b.fleet as never) ?? SAMPLE_FLEET, opts(b)),
  "POST /api/v1/optimize/marketing": (b) => optimizeMarketing(
    needArray(b, "channels") as never, optNum(b, "budget", SAMPLE_BUDGET), opts(b)),
  "POST /api/v1/optimize/production": (b) => optimizeProduction(
    needArray(b, "products") as never, optNum(b, "capacity", SAMPLE_CAPACITY), opts(b)),
  "POST /api/v1/optimize/pricing": (b) => optimizePricing(
    needArray(b, "products") as never, opts(b)),
  "POST /api/v1/optimize/warehouse": (b) => optimizeWarehouse(
    needArray(b, "skus") as never, (b.warehouse as never) ?? SAMPLE_WAREHOUSE, opts(b)),
  "POST /api/v1/optimize/production-schedule": (b) => optimizeJobSchedule(
    needArray(b, "jobs") as never, opts(b)),
};

export const API_EXAMPLES: Record<string, unknown> = {
  schedule: { employees: SAMPLE_EMPLOYEES, demand: DEFAULT_DEMAND, seed: 42 },
  delivery: { stops: SAMPLE_STOPS, fleet: SAMPLE_FLEET, seed: 42 },
  marketing: { channels: SAMPLE_CHANNELS, budget: SAMPLE_BUDGET, seed: 42 },
  production: { products: SAMPLE_PRODUCTS, capacity: SAMPLE_CAPACITY, seed: 42 },
  pricing: { products: SAMPLE_PRICING, seed: 42 },
  warehouse: { skus: SAMPLE_SKUS, warehouse: SAMPLE_WAREHOUSE, seed: 42 },
  "production-schedule": { jobs: SAMPLE_JOBS, seed: 42 },
};

export function openApiSpec(): unknown {
  const paths: Record<string, unknown> = {};
  for (const route of Object.keys(ROUTES)) {
    const path = route.replace("POST ", "");
    const tool = path.split("/").pop()!;
    paths[path] = { post: {
      summary: `Optimise ${tool} with the seeded GA engine`,
      security: [{ ApiKeyAuth: [] }],
      requestBody: { required: true, content: { "application/json": {
        schema: { type: "object" }, example: API_EXAMPLES[tool] } } },
      responses: {
        "200": { description: "Optimised result with baseline comparison and saving percent" },
        "400": { description: "Validation error" },
        "401": { description: "Missing or invalid API key" },
        "429": { description: "Rate limit exceeded" },
      },
    } };
  }
  paths["/api/v1/health"] = { get: { summary: "Health check",
    responses: { "200": { description: "OK" } } } };
  return {
    openapi: "3.1.0",
    info: { title: "Evolutionary Algorithm Lab — Business Optimisation API",
      version: "5.0.0",
      description: "Seeded, reproducible genetic-algorithm optimisation for companies: scheduling, delivery, marketing, production, pricing, warehouse slotting and job sequencing." },
    servers: [{ url: "http://localhost:8787" }],
    components: { securitySchemes: { ApiKeyAuth: {
      type: "apiKey", in: "header", name: "x-api-key" } } },
    paths,
  };
}

export class ApiHandler {
  audit: AuditEntry[] = [];
  private limiter: RateLimiter;
  constructor(private config: ApiConfig) {
    this.limiter = new RateLimiter(config.rateLimitPerMinute ?? 60);
  }
  handle(req: ApiRequest): ApiResponse {
    const now = this.config.now?.() ?? Date.now();
    const path = req.path.split("?")[0].replace(/\/$/, "") || "/";
    if (req.method === "GET" && path === "/api/v1/health")
      return { status: 200, json: { ok: true, version: "5.0.0",
        tools: Object.keys(API_EXAMPLES) } };
    if (req.method === "GET" && path === "/api/v1/openapi.json")
      return { status: 200, json: openApiSpec() };
    const key = req.headers?.["x-api-key"] ?? req.headers?.["X-API-Key"];
    if (!key || !this.config.apiKeys.includes(key))
      return { status: 401, json: { error: "missing or invalid x-api-key" } };
    if (!this.limiter.allow(key, now))
      return { status: 429, json: { error: "rate limit exceeded" } };
    const route = ROUTES[`${req.method} ${path}`];
    if (!route) return { status: 404, json: { error: `no route ${req.method} ${path}` } };
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body !== "object" || Array.isArray(body))
      return { status: 400, json: { error: "body must be a JSON object" } };
    try {
      const result = route(body);
      this.audit = appendAudit(this.audit, {
        at: new Date(now).toISOString(), user: "api", role: "manager",
        action: path, detail: `seed=${optNum(body, "seed", 42)}`,
      });
      return { status: 200, json: { ok: true, tool: path.split("/").pop(), result } };
    } catch (err) {
      return { status: 400, json: { error: err instanceof Error ? err.message : String(err) } };
    }
  }
}
