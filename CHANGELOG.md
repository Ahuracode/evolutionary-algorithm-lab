# Changelog

## v7.0.0 — Quality-diversity logo evolution
- Diagnosis: v6 used one centred renderer + one scalar optimum, so the
  shortlist converged to near-clones (aHash 1.53/64, dHash 1.80/64)
- 35-gene genome: layout family, compass variant, negative space, ring
  style, laurel density, motif dominance, path/stethoscope style, colour
  mode, composition scale; five distinct SVG layout renderers
- Five layout islands with speciation + rare re-speciating migration,
  Pareto selection (simplicity/pattern/novelty/readability), fitness
  sharing, novelty archive seeded with the v6 candidates
- Reference learning as 18-d style features from the 13 supplied logos
  (measured colour/symmetry/radial stats + encoded element presence)
- Human-in-the-loop demo: click favourite candidates and breed them,
  pattern-family presets, 12-candidate grid with layout/novelty labels
- Final multi-seed run: best 0.837, mean pairwise distance 0.430,
  layout entropy 0.987, top-six aHash 10.47/64 and dHash 17.47/64

## v6.2.0 — Reference-pattern logo evolution
- Analysed the user's 13-logo reference collection (style features only):
  wide open-book base, centred emblem stack, compass/north star with
  dotted arc, graduation cap + laurel framing, rising arrow/steps,
  navy+gold dominance, symmetry and negative space
- Five pattern genes (compassSize, arcLaurel, centerStack, arrowRise,
  lineStyle), pattern priors + tighter seeded population, 18%
  reference-pattern fitness term, LOGO_PATTERN_PRIORS export
- Seeded rerun (seed 42, pop 140, 160 gens): 0.709 -> 0.947, six
  distinct candidates in docs/logo-candidates

## v6.2.0 — Logo Evolution world
- Parametric logo genome (book, stepped path, graduation cap, stethoscope;
  navy/teal/sky/gold; no text/shield/heartbeat) evolved by the seeded GA
- Fitness: simplicity, small-size readability, balance, brand, colour harmony
- Demo world with candidate grid, hall of fame, SVG/PNG export of the best
- Seeded top-6 candidates in docs/logo-candidates (seed 42: 0.651 -> 0.981)

## v6.0.0 — EvoOpt commercial platform
- Real auth (scrypt, sessions/JWT, CSRF), orgs/tenants, server-side roles,
  hashed API keys, persisted audit log
- SQLite DB + migrations, Postgres schema, backup/restore scripts
- Billing plans Free/Pro/Team, quotas/metering, Stripe Checkout/webhooks
- Landing/pricing/onboarding FA/EN, admin panel, demo seed
- Docker/compose, health/readiness, structured logs, security headers
- Legal (terms/privacy/SLA), sales one-pager, pitch outline, FAQ, deploy guides

## v5.0.0 — Company platform
- REST API (7 tools, OpenAPI 3.1, API-key auth, rate limit, audit) + Node server
- Management dashboard with saved scenarios and monthly saving projection
- Dynamic pricing (+11.5% sample profit), warehouse slotting (−20.7% travel),
  production scheduling (−34.5% weighted tardiness)
- Demo multi-user roles (admin/manager/viewer) + audit history
- Excel .xlsx import/export (zero-dependency) and Google Sheets CSV import
- PWA (manifest, icon, service worker), CSP, accessibility pass, scorecard

## v4.0.0 — Business optimisation suite
- Shift scheduling, delivery routes, marketing budget, production planning
- CSV import with validation, baseline savings, CSV + printable report export

## v3.0.0 — Race, Pareto, cars, presentation, benchmarks, npm package
## v2.0.0 — Islands, adaptive mutation, 4 new worlds, compare/replay
## v1.0.0 — Creature race, TSP, text evolution, bilingual lab
