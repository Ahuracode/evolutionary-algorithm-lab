# 🏢 Company platform (v5) — سکوی شرکتی

Seven company-facing layers on top of the v4 business suite. Everything is
seeded and reproducible; every optimiser reports its saving versus the
manual baseline a company uses today.

| Layer | What it does | Sample result (seed 42) |
|---|---|---|
| 🔌 **REST API** | `POST /api/v1/optimize/{schedule,delivery,marketing,production,pricing,warehouse,production-schedule}`, OpenAPI 3.1 at `/api/v1/openapi.json`, health check, API-key auth, per-key rate limit, audit log | 7 tools, 401 without key, 429 over limit |
| 📊 **Management dashboard** | Saved scenarios, average saving, projected monthly saving, best scenario, per-tool bar chart | localStorage, survives reload |
| 💲 **Dynamic pricing** | Optimal price per product under demand elasticity + stock caps | **+11.5% profit** vs current prices |
| 📦 **Warehouse slotting** | SKU-to-slot assignment minimising daily picking travel, heavy-item penalty | **−20.7% travel** vs current shelf order |
| 🏭 **Production scheduling** | Job sequencing minimising weighted tardiness + setup changes | **−34.5% weighted tardiness** vs earliest-due-date |
| 👥 **Users, roles, audit** | admin / manager / viewer permission matrix, audit history of runs, imports, exports, logins | viewer is read-only |
| 📗 **Excel & Google Sheets** | Real `.xlsx` import/export (no dependency), Sheets share-link → CSV import | round-trip tested incl. Persian text |

## Run the API

```bash
npm run build
API_KEYS=your-secret-key npm run api        # http://localhost:8787
curl -H "x-api-key: your-secret-key" -H "content-type: application/json" \
  -d '{"products":[{"name":"Tea","currentPrice":42,"unitCost":18,
       "baseDemand":900,"elasticity":1.4,"stock":1400,
       "minPrice":30,"maxPrice":62}],"seed":42}' \
  localhost:8787/api/v1/optimize/pricing
```

The handler (`src/api.ts`) is a pure function, so the same code runs in
Node (`server.mjs`), a serverless function, or the in-browser playground
on the demo page. Request bodies are capped (500 items, 2 MB), generations
are clamped, and every call is audit-logged.

## Data formats

Pricing / warehouse / jobs CSV columns are documented in the UI next to
each tool, with downloadable samples. Excel files use the same columns;
Google Sheets must be shared as "anyone with the link can view".

## Production hardening (honest limits)

The demo login and API keys are **demo-grade**: local roles in the browser,
shared-secret keys on the server. Before selling this to a company, put
behind it: real authentication (OIDC/JWT), TLS, a database for users /
scenarios / audit, per-tenant isolation, and managed secrets. The
optimisation engine, API contract and UI carry over unchanged.
