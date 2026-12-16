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

## Genome (25 genes, each in [0, 1])

`bookWidth, bookCurve, bookLayers, pathSteps, pathCurve, pathWidth,
capSize, capAngle, capLift, tassel, stethoSpread, stethoDrop, chestpiece,
crossSize, symmetry, spacing, stroke, goldShare, tealShare, navyDepth,
compassSize, arcLaurel, centerStack, arrowRise, lineStyle`

Every individual renders as a complete standalone SVG logo
(`logoSvg(genome)` in `src/logo.ts`). Crossover blends/uniformly mixes
genes; mutation is Gaussian jitter; selection is the lab's seeded GA
engine with islands, adaptive mutation, elitism and a hall of fame.

## Fitness (0–1)

| Component | Weight | What it rewards |
|---|---|---|
| Simplicity | 18% | 3–5 steps, few page layers, moderate stroke, restrained gold |
| Small-size readability | 22% | bold cap/book, clear spacing, visible chestpiece + cross |
| Balance | 15% | symmetry pull, cap lift vs book mass, path bend |
| Brand | 15% | cap angle, stethoscope spread/drop, tassel proportion |
| Colour harmony | 8% | navy depth, teal/sky balance, book curve |
| Reference pattern | 18% | compass star, centred stack, symmetry, arc/laurel, rising arrow, navy+gold dominance |
| Design prior | 4% | closeness to pattern target values for all 25 genes |

Interaction penalties: cap crowding the stethoscope, path eating the book,
and a top-heavy cap on a tiny book. The four symbols and the navy palette
are structural — evolution tunes proportions, it cannot break the brief.

## Seeded run (seed 42, population 140, 160 generations)

- Pattern-seeded initial best fitness **0.709** → evolved best **0.947**
- Six candidates: 0.947, 0.931, 0.872, 0.870, 0.867, 0.866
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

## Reference-collection pattern analysis (13 logos, style only)

The user supplied 13 reference logo screenshots; the algorithm learns
recurring *style features* from them, never copies a mark:

- **Open book as a wide base** in nearly every reference — the emblem
  sits centred above it in a vertical stack.
- **Compass / north star** is the dominant guide motif (5 of 13),
  often inside a dotted arc or thin circle.
- **Graduation cap** over the book (3 of 13), sometimes with laurel
  branches framing the composition.
- **Rising arrow / steps** as the growth motif; one medical seal pairs
  a stethoscope/caduceus with an open book.
- **Navy + gold** dominate; teal/sky/green are secondary accents.
- **Symmetry, centred stacking, generous negative space**, thin-line
  emblems or flat fills; wordmarks sit below the mark (our final mark
  stays text-free per brief).

Encoding: five new genes (`compassSize, arcLaurel, centerStack,
arrowRise, lineStyle`), pattern-informed priors (symmetry 0.86,
centerStack 0.84, wide book, level cap, navy/gold dominant, restrained
teal), a tighter pattern-seeded initial population, and an 18%
reference-pattern fitness term. Priors are exported as
`LOGO_PATTERN_PRIORS`.
