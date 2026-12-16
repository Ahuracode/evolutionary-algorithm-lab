# 🧬 Evolutionary Algorithm Lab — آزمایشگاه الگوریتم تکاملی

**Live demo:** https://ahuracode.github.io/evolutionary-algorithm-lab/

![Demo](docs/demo.png)

An interactive, bilingual (Persian/English) genetic-algorithm laboratory that
runs entirely in the browser. Watch natural selection, crossover and mutation
solve seven different problems in real time — then break the parameters,
compare two configurations side by side, and replay history.

## ✨ Seven evolving worlds (v2)

| World | Genome | Fitness | Operators |
|---|---|---|---|
| 🦒 **Creature race** | speed, stamina, agility, size, colour | race performance with balance & synergy | uniform crossover, Gaussian mutation |
| 🗺️ **Iranian cities TSP** | permutation of 14 cities | 1000 / route length | order crossover (OX), swap mutation |
| ✍️ **Text evolution** | character string | matching letters vs target | uniform crossover, random-letter mutation |
| 🎒 **Knapsack** | bitmask of 24 items | value − overweight penalty | uniform crossover, bit-flip |
| 🏔️ **Rastrigin landscape** | point (x, y) | −f(x, y), global min 0 | blend crossover, Gaussian mutation |
| 🎨 **Image evolution** | 26 translucent ellipses | hue match vs target scene | per-blob crossover, jitter mutation |
| 🧠 **Neuroevolution** | 44 weights, 4-6-2 tanh net | food eaten, steering in an arena | uniform crossover, Gaussian mutation |

## 🎛️ Engine & controls (v2)

- **Island model** with ring migration · **adaptive mutation** driven by
  diversity collapse and stagnation · normalised **diversity metric**
- **Comparison mode**: shadow run with 2.5× mutation, dashed on the chart
- **History replay** scrubber · **hall of fame** · **presets**
  (Balanced / Explorer / Islands / Adaptive / Greedy)
- **Export/import** a full run as JSON (continues bit-for-bit) ·
  **shareable seed URLs** · keyboard shortcuts (`Space` `N` `R` `L` `1–7`)
- Population, mutation, crossover, tournament vs roulette, seed;
  live best / average / diversity chart; FA ⇄ EN with full RTL

## 🏗️ Architecture

```
src/
  rng.ts       seeded RNG (mulberry32) + state export/restore
  ga.ts        generic GA engine v2 (islands, adaptive mutation,
               hall of fame, snapshots, export/import)
  problems.ts  seven problem definitions (genome + operators)
  main.ts      Canvas UI, bilingual i18n, charts, comparison, replay
scripts/benchmark.mjs   seeded gen/s + best fitness per problem
tests/                  15 node:test unit tests
docs/ARCHITECTURE.md · docs/ALGORITHMS.md   design & algorithm notes (FA/EN)
```

The engine knows nothing about giraffes or cities: a problem is just
`randomGenome / fitness / crossover / mutate / clone`.

## 🚀 Run it

```bash
npm install
npm test          # build + 15 unit tests
npm run benchmark # seeded benchmark for all seven worlds
npm start         # build + serve on http://localhost:4173
```

## 📄 Resume bullets

- Built a bilingual (FA/EN, RTL) interactive genetic-algorithm lab in
  TypeScript with a generic, seeded, fully tested GA engine (tournament/
  roulette selection, elitism, OX crossover, island model with ring
  migration, adaptive mutation) solving seven problems live in the browser:
  creature traits, Iranian-city TSP, text, knapsack, Rastrigin optimisation,
  image evolution and neuroevolution.
- Comparison mode, history replay, hall of fame, run export/import and
  shareable seed URLs; deployed to GitHub Pages with CI on every push.

---

<div dir="rtl" lang="fa">

## آزمایشگاه الگوریتم تکاملی — نسخهٔ ۲

دموی تعاملی و دوزبانهٔ الگوریتم ژنتیک با هفت دنیای تکاملی: مسابقهٔ
موجودات، مسیر ۱۴ شهر ایران، تکامل متن، کوله‌پشتی، چشم‌انداز راسترین،
تکامل تصویر با بیضی‌های نیمه‌شفاف و نوروتکامل شبکهٔ عصبی کوچک.
مدل جزیره‌ای با مهاجرت، جهش تطبیقی، حالت مقایسهٔ دو تنظیم، بازپخش
تاریخچه، تالار افتخار، پیش‌تنظیم‌ها، خروجی و ورودی اجرای کامل و لینک
اشتراک بذر دارد؛ ۱۵ تست واحد و بنچمارک و CI روی هر پوش اجرا می‌شود.

### خط رزومه

- ساخت آزمایشگاه تعاملی و دوزبانهٔ الگوریتم ژنتیک با TypeScript: موتور
  عمومی و تست‌شده با مدل جزیره‌ای و مهاجرت، جهش تطبیقی و ترکیب OX،
  برای هفت مسئله از کوله‌پشتی و راسترین تا تکامل تصویر و نوروتکامل،
  با حالت مقایسه، بازپخش تاریخچه و انتشار روی GitHub Pages و CI.

</div>

## License

MIT
