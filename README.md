# 🧬 Evolutionary Algorithm Lab — آزمایشگاه الگوریتم تکاملی

**Live demo:** https://ahuracode.github.io/evolutionary-algorithm-lab/

![Demo](docs/cars.png)

| Algorithm race | Pareto front |
|---|---|
| ![Race](docs/race.png) | ![Pareto](docs/pareto.png) |

An interactive, bilingual (Persian/English) genetic-algorithm laboratory that
runs entirely in the browser. Watch natural selection, crossover and mutation
solve eight different problems in real time — then use the **business
optimisation suite** and **company platform** on real company problems
with your own CSV / Excel / Google Sheets data — or call the REST API.

## 🏢 EvoOpt commercial platform (v6) — sellable product layer

The lab is now also **EvoOpt**, a commercial SaaS-ready platform:
real email/password auth (scrypt, sessions + JWT, CSRF), organisations/
tenants with server-enforced admin/manager/viewer roles, hashed API keys,
usage metering with Free/Pro/Team quotas, Stripe Checkout + verified
webhooks (env-configured, honest 501 until keys are set), email
verification/password reset (SMTP env), SQLite database with backup/
restore + Postgres schema, landing/pricing/onboarding FA/EN, platform
admin panel, Docker + compose deployment, legal/sales templates.
Guide: [docs/COMMERCIAL.md](docs/COMMERCIAL.md) ·
Owner steps before charging: [docs/OWNER-CHECKLIST.md](docs/OWNER-CHECKLIST.md)

```bash
npm ci && npm run build
JWT_SECRET=$(openssl rand -hex 32) npm run seed  # demo org, change password
JWT_SECRET=... node server.mjs                   # landing / · lab /app · admin /admin
# or: JWT_SECRET=... docker compose up --build
```

## ✨ Eight evolving worlds + race + Pareto (v3)

| World | Genome | Fitness | Operators |
|---|---|---|---|
| 🦒 **Creature race** | speed, stamina, agility, size, colour | race performance with balance & synergy | uniform crossover, Gaussian mutation |
| 🗺️ **Iranian cities TSP** | permutation of 14 cities | 1000 / route length | order crossover (OX), swap mutation |
| ✍️ **Text evolution** | character string | matching letters vs target | uniform crossover, random-letter mutation |
| 🎒 **Knapsack** | bitmask of 24 items | value − overweight penalty | uniform crossover, bit-flip |
| 🏔️ **Rastrigin landscape** | point (x, y) | −f(x, y), global min 0 | blend crossover, Gaussian mutation |
| 🎨 **Image evolution** | 26 translucent ellipses | hue match vs target scene | per-blob crossover, jitter mutation |
| 🧠 **Neuroevolution** | 44 weights, 4-6-2 tanh net | food eaten, steering in an arena | uniform crossover, Gaussian mutation |
| 🏎️ **Racing cars** | power, grip, aero, weight, gearing | −lap time on a 10-sector circuit | blend crossover, Gaussian mutation |
| 🏁 **Algorithm race** | GA vs greedy vs random vs simulated annealing | same knapsack, equal 12,000-evaluation budget | best-so-far chart + results table |
| 🎯 **Pareto multi-objective** | knapsack bitmask, 3 objectives | maximise value, minimise weight + volume (NSGA-II) | nondominated sorting + crowding |


## 🎓 Logo Evolution (v7) — quality-diversity logo design

![Evolved logo candidates](docs/logo.png)

v6 converged to near-clones (perceptual aHash distance 1.53/64), so v7
rebuilds the search: a 35-gene genome, **five layout islands** (central
emblem, diagonal journey, circular badge, minimal line, flat geometric)
with speciation, **Pareto selection** over simplicity / reference-pattern
match / novelty / readability, **fitness sharing**, and a **novelty
archive seeded with the v6 shortlist** so similarity to last time is
penalised. Reference style is an 18-d feature vector measured/encoded
from 13 supplied logos (features only, no copy). The demo adds
human-in-the-loop breeding: click favourites, breed them.

Final run (seeds 42/7/2026, pop 180 each, 180 generations): best quality
**0.837**, 12 candidates with mean pairwise distance **0.430**, layout
entropy **0.987**, top-six perceptual distance **aHash 10.47/64,
dHash 17.47/64** (v6: 1.53 / 1.80). Candidates in
[docs/logo-candidates/](docs/logo-candidates/).
Live: `?mode=logo` · Guide: [docs/LOGO.md](docs/LOGO.md) ·
Reproduce: `npm run logo`

## 💼 Business optimisation suite (v4) — useful for companies

Four company tools on the same engine, each comparing itself against the
manual method used today. Import your own CSV, see the saving, export the
result as CSV or a printable report. Full guide: [docs/BUSINESS.md](docs/BUSINESS.md).

![Business optimisation suite](docs/business.png)

| Tool | Problem | Sample-data result (seed 42) |
|---|---|---|
| 🗓️ **Shift scheduling** | weekly roster, availability / max shifts / senior-per-shift / fairness | **10.9% cheaper**, 0 constraint violations |
| 🚚 **Delivery routes** | vehicle capacity + time windows, giant-tour split + 2-opt | **53.1% less distance**, 0 late minutes |
| 📣 **Marketing budget** | diminishing-returns channels, min/max spend | **+9.4% revenue** on the same budget |
| 🏭 **Production planning** | capacity allocation by margin, holding/stockout costs | **+20.8% profit**, same service level |

## 🏢 Company platform (v5) — API, dashboard, pricing, warehouse

![Company platform](docs/company.png)

| Layer | What | Sample result (seed 42) |
|---|---|---|
| 🔌 **REST API** | 7 optimise endpoints, OpenAPI 3.1, API-key auth, rate limit, audit | `npm run api` → :8787 |
| 📊 **Dashboard** | saved scenarios, average saving, monthly projection, chart | localStorage |
| 💲 **Dynamic pricing** | elasticity + stock-capped optimal prices | **+11.5% profit** |
| 📦 **Warehouse slotting** | SKU slots minimising picking travel | **−20.7% travel** |
| 🏭 **Production scheduling** | job sequencing vs weighted tardiness + setups | **−34.5% tardiness** |
| 👥 **Roles & audit** | admin/manager/viewer matrix + audit history | viewer read-only |
| 📗 **Excel & Sheets** | real .xlsx import/export, Sheets link import | zero dependencies |

Full guide: [docs/COMPANY.md](docs/COMPANY.md) · Scorecard (100/100 with
evidence): [docs/SCORECARD.md](docs/SCORECARD.md)

## 🎛️ Engine & controls (v3)

- **Island model** with ring migration · **adaptive mutation** driven by
  diversity collapse and stagnation · normalised **diversity metric**
- **Comparison mode**: shadow run with 2.5× mutation, dashed on the chart
- **History replay** scrubber · **hall of fame** · **presets**
  (Balanced / Explorer / Islands / Adaptive / Greedy)
- **Export/import** a full run as JSON (continues bit-for-bit) ·
  **shareable seed URLs** · keyboard shortcuts (`Space` `N` `R` `L` `1–9` `0`)
- **Presentation mode**: guided auto-demo with FA/EN narration for
  interviews (`?present=1`), step next/prev/exit
- Population, mutation, crossover, tournament vs roulette, seed;
  live best / average / diversity chart; FA ⇄ EN with full RTL

## 🏗️ Architecture

```
src/
  rng.ts       seeded RNG (mulberry32) + state export/restore
  ga.ts        generic GA engine v2 (islands, adaptive mutation,
               hall of fame, snapshots, export/import)
  problems.ts  eight problem definitions (genome + operators)
  race.ts      GA vs greedy vs random vs simulated annealing
  pareto.ts    NSGA-II-lite (nondominated sort + crowding + hypervolume)
  presentation.ts  guided demo narration steps (FA/EN)
  business.ts    company suite: scheduling / delivery / marketing / production + CSV
  business-ui.ts business suite UI (CSV import/export, printable report)
  company.ts     pricing / warehouse / job scheduling / dashboard / roles / xlsx
  company-ui.ts  company platform UI (dashboard, API playground, audit)
  api.ts         REST handler (auth, rate limit, OpenAPI) + server.mjs
  index.ts     public library entry point (npm package)
  logo.ts      logo-evolution genome, fitness, SVG renderer, candidates
  main.ts      Canvas UI, bilingual i18n, charts, comparison, replay
scripts/benchmark.mjs   seeded multi-seed public benchmarks
tests/                  node:test unit tests (incl. logo evolution)
docs/API.md · docs/BENCHMARKS.md · docs/ARCHITECTURE.md · docs/ALGORITHMS.md · docs/BUSINESS.md · docs/COMPANY.md · docs/SCORECARD.md
```

The engine knows nothing about giraffes or cities: a problem is just
`randomGenome / fitness / crossover / mutate / clone`.

## 🚀 Run it

```bash
npm install
npm test          # build + 34 unit tests
npm run benchmark # seeded multi-seed benchmark, all worlds + race + NSGA-II
npm pack          # installable library tarball (see docs/API.md)
npm start         # build + serve on http://localhost:4173
```

## 📄 Resume bullets

- Built a bilingual (FA/EN, RTL) interactive genetic-algorithm lab in
  TypeScript with a generic, seeded, fully tested GA engine (tournament/
  roulette selection, elitism, OX crossover, island model with ring
  migration, adaptive mutation) solving eight problems live in the browser,
  from Iranian-city TSP and neuroevolution to evolving racing cars.
- Built a company business-optimisation suite on the same engine: shift
  scheduling with a constraint-repair operator, delivery routing with
  capacity/time windows, marketing budget allocation with diminishing
  returns and production planning — CSV import of real company data with
  validation, baseline-vs-optimised savings reporting, CSV export and
  printable reports (sample data: 10.9% cheaper rosters, 53.1% shorter
  routes, +9.4% marketing revenue, +20.8% production profit).
- Added an equal-budget algorithm race (GA vs greedy vs random vs simulated
  annealing), NSGA-II multi-objective optimisation with Pareto-front
  visualisation, a guided presentation mode, reproducible public benchmarks
  and an installable npm library package; CI + GitHub Pages on every push.

---

<div dir="rtl" lang="fa">

## آزمایشگاه الگوریتم تکاملی — نسخهٔ ۴

دموی تعاملی و دوزبانهٔ الگوریتم ژنتیک با هشت دنیای تکاملی و بخش
بهینه‌سازی کسب‌وکار برای شرکت‌ها: شیفت‌بندی نیروها، مسیر تحویل، بودجهٔ
بازاریابی و برنامه‌ریزی تولید با واردات CSV دادهٔ واقعی شرکت، گزارش
صرفه‌جویی نسبت به روش دستی، خروجی CSV و گزارش چاپی. روی دادهٔ نمونه:
شیفت‌بندی ۱۰٫۹٪ ارزان‌تر، مسیر تحویل ۵۳٫۱٪ کوتاه‌تر، درآمد بازاریابی
۹٫۴٪ و سود تولید ۲۰٫۸٪ بیشتر. ۳۴ تست واحد و CI روی هر پوش اجرا می‌شود.

### خط رزومه

- ساخت آزمایشگاه تعاملی و دوزبانهٔ الگوریتم ژنتیک با TypeScript و بخش
  بهینه‌سازی کسب‌وکار برای شرکت‌ها (شیفت‌بندی، مسیر تحویل، بودجهٔ
  بازاریابی، برنامه‌ریزی تولید) با واردات CSV، گزارش صرفه‌جویی نسبت به
  روش دستی و خروجی گزارش؛ موتور عمومی تست‌شده با مدل جزیره‌ای، NSGA-II
  چندهدفه، بنچمارک عمومی و پکیج npm، با انتشار روی GitHub Pages و CI.

</div>

## License

MIT
