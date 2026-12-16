#!/usr/bin/env node
/** REST API server (v5). Usage:
 *    npm run build && API_KEYS=demo-key node server.mjs   # port 8787
 *  Then: curl -H "x-api-key: demo-key" -H "content-type: application/json" \
 *          -d '{"products":[...]}' localhost:8787/api/v1/optimize/pricing
 *  OpenAPI: GET /api/v1/openapi.json · Health: GET /api/v1/health
 *  The handler is pure (src/api.ts) so it also drops into serverless. */
import { createServer } from "node:http";
import { ApiHandler } from "./dist/api.js";

const port = Number(process.env.PORT ?? 8787);
const apiKeys = (process.env.API_KEYS ?? "demo-key").split(",").map((s) => s.trim()).filter(Boolean);
const handler = new ApiHandler({ apiKeys, rateLimitPerMinute: Number(process.env.RATE_LIMIT ?? 60) });

const server = createServer((req, res) => {
  const send = (status, json) => {
    res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": process.env.CORS_ORIGIN ?? "*",
      "access-control-allow-headers": "content-type, x-api-key",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "x-content-type-options": "nosniff",
    });
    res.end(JSON.stringify(json));
  };
  if (req.method === "OPTIONS") return send(204, {});
  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
    if (raw.length > 2_000_000) { send(413, { error: "body too large" }); req.destroy(); }
  });
  req.on("end", () => {
    let body = {};
    if (raw) {
      try { body = JSON.parse(raw); }
      catch { return send(400, { error: "invalid JSON body" }); }
    }
    const { status, json } = handler.handle({
      method: req.method, path: req.url ?? "/",
      headers: req.headers, body,
    });
    send(status, json);
  });
});
server.listen(port, () => {
  console.log(`🧬 Business Optimisation API on http://localhost:${port}`);
  console.log(`   health:  GET  /api/v1/health`);
  console.log(`   openapi: GET  /api/v1/openapi.json`);
  console.log(`   tools:   POST /api/v1/optimize/{schedule,delivery,marketing,production,pricing,warehouse,production-schedule}`);
});
