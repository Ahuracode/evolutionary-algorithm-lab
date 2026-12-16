# 🧬 Evolutionary Algorithm Lab — آزمایشگاه الگوریتم تکاملی

**Live demo:** https://ahuracode.github.io/evolutionary-algorithm-lab/

![Demo](docs/cars.png)

| Algorithm race | Pareto front |
|---|---|
| ![Race](docs/race.png) | ![Pareto](docs/pareto.png) |

An interactive, bilingual (Persian/English) genetic-algorithm laboratory that
runs entirely in the browser. Watch natural selection, crossover and mutation
solve eight different problems in real time — then break the parameters,
compare two configurations side by side, and replay history.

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
  index.ts     public library entry point (npm package)
  main.ts      Canvas UI, bilingual i18n, charts, comparison, replay
scripts/benchmark.mjs   seeded multi-seed public benchmarks
tests/                  21 node:test unit tests
docs/API.md · docs/BENCHMARKS.md · docs/ARCHITECTURE.md · docs/ALGORITHMS.md
```

The engine knows nothing about giraffes or cities: a problem is just
`randomGenome / fitness / crossover / mutate / clone`.

## 🚀 Run it

```bash
npm install
npm test          # build + 21 unit tests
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
- Added an equal-budget algorithm race (GA vs greedy vs random vs simulated
  annealing), NSGA-II multi-objective optimisation with Pareto-front
  visualisation, a guided presentation mode, reproducible public benchmarks
  and an installable npm library package; CI + GitHub Pages on every push.

---

<div dir="rtl" lang="fa">

## آزمایشگاه الگوریتم تکاملی — نسخهٔ ۳

دموی تعاملی و دوزبانهٔ الگوریتم ژنتیک با هشت دنیای تکاملی، از مسابقهٔ
موجودات و مسیر ۱۴ شهر ایران تا ماشین‌های مسابقه‌ای و نوروتکامل؛
به‌همراه مسابقهٔ الگوریتم‌ها با بودجهٔ برابر، بهینه‌سازی چندهدفهٔ
NSGA-II با جبههٔ پارتو، حالت ارائهٔ خودکار برای مصاحبه، بنچمارک عمومی
چندبذری و پکیج کتابخانه‌ای npm. ۲۱ تست واحد و CI روی هر پوش اجرا می‌شود.

### خط رزومه

- ساخت آزمایشگاه تعاملی و دوزبانهٔ الگوریتم ژنتیک با TypeScript: موتور
  عمومی و تست‌شده با مدل جزیره‌ای و جهش تطبیقی برای هشت مسئله، مسابقهٔ
  الگوریتم‌ها با بودجهٔ برابر، NSGA-II چندهدفه با جبههٔ پارتو، حالت
  ارائه، بنچمارک عمومی و پکیج npm، با انتشار روی GitHub Pages و CI.

</div>

## License

MIT
