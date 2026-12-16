# Security policy

- The demo page runs fully client-side; company data never leaves the
  browser. A Content-Security-Policy meta restricts scripts to `'self'`
  and connections to the page origin + Google Sheets export.
- The REST API requires an `x-api-key` header, rate-limits per key,
  caps request bodies (2 MB) and item counts (500), clamps generations,
  validates inputs and audit-logs every optimisation call.
- Demo users/roles in the browser and shared API keys are demo-grade.
  Production deployments must add real authentication (OIDC/JWT), TLS,
  a database and per-tenant isolation — see docs/COMPANY.md.
- Report vulnerabilities via a GitHub issue on this repository.
  Never commit real API keys; pass them via the `API_KEYS` env var.
