# Architecture — معماری

```
src/
  rng.ts       seeded RNG (mulberry32) with state export/restore
  ga.ts        generic GA engine v2 (islands, migration, adaptive
               mutation, hall of fame, snapshots, export/import)
  problems.ts  seven problem definitions (genome + operators)
  main.ts      Canvas UI, bilingual i18n, charts, comparison, replay
scripts/
  benchmark.mjs  seeded generations/sec + best fitness per problem
tests/         node:test unit tests (15)
```

The engine is problem-agnostic: a problem is just
`randomGenome / fitness / crossover / mutate / clone`. The UI keeps one
`GeneticAlgorithm` instance per world (plus a shadow instance per world
for comparison mode) and renders the champion genome each frame.

## Engine v2

- **Island model** — the flat population is sliced into `islands`
  sub-populations that evolve independently; every `migrationInterval`
  generations each island's champion replaces the worst member of the
  next island (ring migration). Preserves diversity longer than a
  single panmictic population.
- **Adaptive mutation** — the effective rate is boosted ×1.6–×2.5 when
  normalised diversity collapses and ×1.4–×2 when the best fitness
  stagnates, capped at 0.6.
- **Diversity metric** — fitness std-dev normalised by
  `|average| + (best − worst)`, recorded per generation and charted.
- **Hall of fame** — top-10 distinct champions with their generation.
- **Snapshots** — champion genome per generation (last 600) powering
  the history-replay scrubber.
- **Export/import** — full run JSON (config, population, RNG state,
  history, hall of fame); re-importing continues the run bit-for-bit.
- **Shareable seeds** — mode/lang/seed/config live in URL parameters.

## معماری (فارسی)

موتور از مسئله مستقل است؛ هر مسئله فقط ژنوم و عملگرهایش را تعریف
می‌کند. در نسخهٔ ۲ مدل جزیره‌ای با مهاجرت حلقه‌ای، جهش تطبیقی بر
اساس تنوع و رکود، تالار افتخار، بازپخش تاریخچه و خروجی/ورودی کامل
اجرا اضافه شده است. رابط کاربری برای هر دنیا یک نمونهٔ موتور (و یک
نمونهٔ سایه برای حالت مقایسه) نگه می‌دارد.
