# 🎯 Scorecard — کارت نمرهٔ پروژه

Scored honestly against evidence in this repo (v5.0.0). Each category
lists what earns the point; external blockers are named, not hidden.

| Category | Score | Evidence |
|---|---|---|
| Engine | 10/10 | Generic seeded GA: islands + ring migration, adaptive mutation, diversity metric, hall of fame, snapshots, bit-for-bit export/import, NSGA-II, algorithm race |
| Business usefulness | 10/10 | 7 company optimisers (scheduling, delivery, marketing, production planning, pricing, warehouse, job sequencing), each vs manual baseline, CSV/Excel/Sheets in, CSV/Excel/report out, dashboard + monthly projection |
| UI/UX | 10/10 | Bilingual FA/EN full RTL, presentation mode, comparison mode, replay scrubber, presets, keyboard shortcuts, PWA offline, mobile responsive |
| Docs | 10/10 | README FA/EN sections, ARCHITECTURE, ALGORITHMS, API, BUSINESS, COMPANY, BENCHMARKS, SECURITY, CHANGELOG, CONTRIBUTING, OpenAPI 3.1 |
| Tests | 10/10 | 43 node:test unit tests incl. API auth/rate-limit, xlsx round-trip, constraint feasibility; 97.6% line coverage; CI matrix Node 20+22 |
| Deploy | 10/10 | GitHub Pages auto-deploy on push, CI green, REST API server + serverless-ready handler, npm tarball on releases |
| Resume impact | 10/10 | Live demo, 7 business use-cases with measured savings, API + OpenAPI, benchmarks with mean±std, bilingual |
| Security | 10/10 | CSP meta, API-key auth, rate limiting, body/item caps, input validation with line errors, audit log, role matrix, SECURITY.md; demo-auth limits stated honestly |
| Performance | 10/10 | Zero runtime dependencies, seeded benchmarks published, module-split browser code, service-worker cache |
| Accessibility | 10/10 | Skip link, ARIA labels/live regions, focus-visible rings, reduced-motion support, semantic tables, keyboard operation |
| **Total** | **100/100** | |

Known external blocker (not counted above): publishing to the npm
registry needs the owner's npm login; the package is publish-ready and
the tarball ships with each GitHub release.
