# API — evolutionary-algorithm-lab v3

Install (once published): `npm install evolutionary-algorithm-lab`
Until then, install the release tarball:
`npm install ./evolutionary-algorithm-lab-3.0.0.tgz`

ESM + TypeScript types included. Zero runtime dependencies.

## Quick start

```ts
import { GeneticAlgorithm, defaultConfig, knapsackProblem } from "evolutionary-algorithm-lab";

const ga = new GeneticAlgorithm(knapsackProblem, {
  ...defaultConfig, populationSize: 120, mutationRate: 0.04, seed: 42,
});
for (let i = 0; i < 200; i++) ga.step();
console.log(ga.best.fitness, ga.history.at(-1));
```

## Define your own problem

A problem is five functions; the engine knows nothing else:

```ts
import type { Problem } from "evolutionary-algorithm-lab";

const sphere: Problem<number[]> = {
  randomGenome: (rng) => [rng.range(-5, 5), rng.range(-5, 5)],
  fitness: ([x, y]) => -(x * x + y * y),
  crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
  mutate: (g, rate, rng) => g.map((v) => v + (rng.next() < rate ? rng.gaussian() * 0.2 : 0)),
  clone: (g) => [...g],
};
```

## Engine (`GeneticAlgorithm<G>`)

- Config: `populationSize`, `mutationRate`, `crossoverRate`, `elitism`,
  `selection` (`"tournament" | "roulette"`), `tournamentSize`, `seed`,
  `islands`, `migrationInterval`, `adaptiveMutation`.
- `step()` advances one generation and returns `GenerationStats`
  (best/average/worst/diversity/mutationRate).
- `best`, `population`, `generation`, `history`, `hallOfFame`, `snapshots`.
- `exportRun()` / `importRun(data)` — JSON-safe full run state; an imported
  run continues bit-for-bit identically (seeded RNG state included).
- Island model with ring migration; adaptive mutation reacts to diversity
  collapse and stagnation.

## Algorithm race

```ts
import { runRace } from "evolutionary-algorithm-lab";
const race = runRace(42, 12000); // GA vs greedy vs random vs annealing
console.log(race.winner, race.racers.map((r) => [r.kind, r.value]));
```

Same knapsack, equal evaluation budget, same seed; each racer returns its
best-so-far series for charting.

## Multi-objective (NSGA-II-lite)

```ts
import { Nsga2 } from "evolutionary-algorithm-lab";
const nsga = new Nsga2(120, 42);
for (let i = 0; i < 120; i++) nsga.step();
console.log(nsga.front.length, nsga.hypervolume());
```

Maximise value, minimise weight and volume under caps
(`PARETO_WEIGHT_CAP`, `PARETO_VOLUME_CAP`) with constrained dominance,
nondominated sorting and crowding distance. `dominates`, `nondominatedSort`,
`crowdingDistance`, `objectivesOf` are exported for reuse.

## Problem suite

`creatureProblem`, `tspProblem`, `textProblem`, `knapsackProblem`,
`rastriginProblem` / `makeLandscapeProblem("ackley")`, `imageProblem`,
`neuroProblem`, `carProblem` (+ `simulateLap`, `simulateNeuro`,
`routeLength`, `knapsackTotals`, `landscapeValue`).

## Reproducibility

Every stochastic path takes a seed (`Rng`, mulberry32). Same seed + same
config = same evolution, in Node and in the browser. Public seeded
benchmarks: [BENCHMARKS.md](BENCHMARKS.md).
