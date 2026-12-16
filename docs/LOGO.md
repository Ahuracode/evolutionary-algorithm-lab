# 🎓 Logo Evolution — تکامل لوگو

Can a logo be designed with an evolutionary algorithm? Yes — this world
does it live: **https://ahuracode.github.io/evolutionary-algorithm-lab/?mode=logo**

## The brand brief (Erfan Hashmpur)

From the public channel analysis: a personal, friendly Konkur (Iranian
university-entrance) mentor brand for experimental-science students aiming
at medicine. Constraints honoured by construction:

- **No text** under the mark, **no shield**, **no heartbeat/ECG line**
- **Graduation cap** = university / medicine goal
- **Open book** = study / Konkur, **ascending stepped path** = the personal journey
- **Stethoscope** = medicine
- Colours only from the navy family: **navy + teal + sky + a gold accent**

## Genome (20 genes, each in [0, 1])

`bookWidth, bookCurve, bookLayers, pathSteps, pathCurve, pathWidth,
capSize, capAngle, capLift, tassel, stethoSpread, stethoDrop, chestpiece,
crossSize, symmetry, spacing, stroke, goldShare, tealShare, navyDepth`

Every individual renders as a complete standalone SVG logo
(`logoSvg(genome)` in `src/logo.ts`). Crossover blends/uniformly mixes
genes; mutation is Gaussian jitter; selection is the lab's seeded GA
engine with islands, adaptive mutation, elitism and a hall of fame.

## Fitness (0–1)

| Component | Weight | What it rewards |
|---|---|---|
| Simplicity | 22% | 3–5 steps, few page layers, moderate stroke, restrained gold |
| Small-size readability | 26% | bold cap/book, clear spacing, visible chestpiece + cross |
| Balance | 18% | symmetry pull, cap lift vs book mass, path bend |
| Brand | 18% | cap angle, stethoscope spread/drop, tassel proportion |
| Colour harmony | 10% | navy depth, teal/sky balance, book curve |
| Design prior | 6% | closeness to calm target values for all 20 genes |

Interaction penalties: cap crowding the stethoscope, path eating the book,
and a top-heavy cap on a tiny book. The four symbols and the navy palette
are structural — evolution tunes proportions, it cannot break the brief.

## Seeded run (seed 42, population 140, 160 generations)

- Initial best fitness **0.651** → evolved best **0.981**
- Six distinct hall-of-fame candidates exported to
  [`docs/logo-candidates/`](logo-candidates/) (`candidate-1.svg` …
  `candidate-6.svg` + `report.json` with genomes and fitness parts)

Reproduce or explore other seeds:

```bash
npm run build
node scripts/evolve-logo.mjs docs/logo-candidates 42 160 140
```

In the demo you can watch generations evolve, use the history scrubber and
hall of fame, compare two mutation configs, share a seed URL, and export
the current best logo as **SVG** or **PNG** (1024×1024).

## Honest limits

Fitness encodes design priors (simplicity/readability/balance), not human
taste. Treat the evolved shortlist as strong starting marks: a designer
should still do a final vector polish, check trademark similarity, and
test the chosen mark at favicon/avatar sizes before brand rollout.
