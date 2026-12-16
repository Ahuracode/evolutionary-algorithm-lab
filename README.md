# 🧬 Evolutionary Algorithm Lab — آزمایشگاه الگوریتم تکاملی

**Live demo:** https://ahuracode.github.io/evolutionary-algorithm-lab/

![Demo](docs/demo.png)

An interactive, bilingual (Persian/English) genetic-algorithm laboratory that runs
entirely in the browser. Watch natural selection, crossover and mutation solve
three different problems in real time — then break the parameters and see what happens.

## ✨ Three evolving worlds

| World | Genome | Fitness | Operators |
|---|---|---|---|
| 🦒 **Creature race** | speed, stamina, agility, size, colour | race performance with balance & synergy | uniform crossover, Gaussian mutation |
| 🗺️ **Iranian cities TSP** | permutation of 14 cities | 1000 / route length | order crossover (OX), swap mutation |
| ✍️ **Text evolution** | character string | matching letters vs target | uniform crossover, random-letter mutation |

## 🎛️ Controls

Population size · mutation rate · crossover rate · tournament vs roulette
selection · pause / single-step / reset · live best-vs-average fitness chart ·
FA ⇄ EN toggle with full RTL layout.

## 🏗️ Architecture

```
src/
  rng.ts       seeded RNG (mulberry32) — every run reproducible
  ga.ts        generic, problem-agnostic GA engine (elitism, stats, history)
  problems.ts  the three problem definitions (genome + operators)
  main.ts      Canvas UI, bilingual i18n, live chart
tests/         node:test unit tests (improvement, monotonic elitism, TSP validity…)
```

The engine knows nothing about giraffes or cities: a problem is just
`randomGenome / fitness / crossover / mutate / clone`. Adding a fourth world
is ~30 lines.

## 🚀 Run it

```bash
npm install
npm test        # build + 7 unit tests
npm start       # build + serve on http://localhost:4173
```

## 📄 Resume bullets

- Built a bilingual (FA/EN, RTL) interactive genetic-algorithm lab in TypeScript
  with a generic, seeded, fully tested GA engine (tournament/roulette selection,
  elitism, OX crossover) solving creature-trait, TSP and text-evolution problems live in the browser.
- Deployed to GitHub Pages with CI (build + unit tests on every push);
  deterministic seeded RNG makes every evolutionary run reproducible.

---

<div dir="rtl" lang="fa">

## آزمایشگاه الگوریتم تکاملی

دموی تعاملی و دوزبانهٔ الگوریتم ژنتیک که کاملاً در مرورگر اجرا می‌شود:
مسابقهٔ موجودات با صفت‌های سرعت و استقامت و چابکی، کوتاه‌ترین مسیر میان
۱۴ شهر ایران، و تکامل متن تا رسیدن به جملهٔ هدف. اندازهٔ جمعیت، نرخ جهش و
ترکیب و نوع انتخاب قابل تنظیم است و نمودار برازندگی زنده رسم می‌شود.
موتور الگوریتم عمومی و مستقل از مسئله است و با بذر ثابت، هر اجرا دقیقاً
قابل تکرار است؛ ۷ تست واحد و CI روی هر پوش اجرا می‌شود.

### خط رزومه

- ساخت آزمایشگاه تعاملی و دوزبانهٔ الگوریتم ژنتیک با TypeScript: موتور عمومی
  و تست‌شده با انتخاب مسابقه‌ای/رولت، نخبه‌گرایی و ترکیب OX، برای سه مسئلهٔ
  صفت موجودات، مسیر شهرهای ایران و تکامل متن، با انتشار روی GitHub Pages و CI.

</div>

## License

MIT
