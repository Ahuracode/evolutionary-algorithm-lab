// Public benchmark (v3 stage 5): seeded multi-seed runs on every world
// plus the algorithm race and NSGA-II. Reproducible:
//   npm run benchmark           # print table
//   npm run benchmark:write     # also write docs/BENCHMARKS.md + .json
import { writeFileSync } from "node:fs";
import { GeneticAlgorithm, defaultConfig } from "../dist/ga.js";
import {
  creatureProblem, tspProblem, textProblem, knapsackProblem, rastriginProblem,
  imageProblem, neuroProblem, carProblem, routeLength, simulateLap,
} from "../dist/problems.js";
import { runRace } from "../dist/race.js";
import { Nsga2 } from "../dist/pareto.js";

const SEEDS = [1, 7, 13, 42, 99];
const stats = (xs) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
  return { mean, sd, min: Math.min(...xs), max: Math.max(...xs) };
};
const fmt = (s, d = 3) => `${s.mean.toFixed(d)} ± ${s.sd.toFixed(d)}`;

const cases = [
  ["creatures", creatureProblem, 80, 0.08, 150, (g) => g.best.fitness],
  ["tsp-route-length", tspProblem, 120, 0.05, 300, (g) => routeLength(g.best.genome)],
  ["text-match", textProblem, 200, 0.03, 300, (g) => g.best.fitness],
  ["knapsack-value", knapsackProblem, 120, 0.04, 200, (g) => g.best.fitness],
  ["rastrigin-f", rastriginProblem, 140, 0.12, 300, (g) => -g.best.fitness],
  ["image-match", imageProblem, 90, 0.1, 120, (g) => g.best.fitness],
  ["neuro-fitness", neuroProblem, 110, 0.08, 160, (g) => g.best.fitness],
  ["car-lap-seconds", carProblem, 100, 0.08, 200, (g) => simulateLap(g.best.genome).lapTime],
];

const rows = [];
for (const [name, problem, pop, mut, gens, metric] of cases) {
  const values = [], times = [];
  for (const seed of SEEDS) {
    const ga = new GeneticAlgorithm(problem,
      { ...defaultConfig, populationSize: pop, mutationRate: mut, seed });
    const t0 = performance.now();
    for (let i = 0; i < gens; i++) ga.step();
    times.push(performance.now() - t0);
    values.push(metric(ga));
  }
  const s = stats(values);
  rows.push({ problem: name, generations: gens, population: pop, seeds: SEEDS,
    mean: +s.mean.toFixed(4), sd: +s.sd.toFixed(4), min: +s.min.toFixed(4),
    max: +s.max.toFixed(4), msPerRun: Math.round(stats(times).mean) });
  console.log(`${name.padEnd(18)} ${fmt(s)}  (min ${s.min.toFixed(3)}, max ${s.max.toFixed(3)}, ${gens} gens, ${rows.at(-1).msPerRun}ms/run)`);
}

// Algorithm race across seeds (equal 12,000-evaluation budget).
const raceByKind = {};
for (const seed of SEEDS) {
  for (const r of runRace(seed).racers) (raceByKind[r.kind] ??= []).push(r.value);
}
const raceRows = Object.entries(raceByKind).map(([kind, values]) => {
  const s = stats(values);
  console.log(`race:${kind.padEnd(13)} value ${fmt(s, 1)}  (min ${s.min}, max ${s.max})`);
  return { racer: kind, mean: +s.mean.toFixed(2), sd: +s.sd.toFixed(2), min: s.min, max: s.max };
});

// NSGA-II hypervolume across seeds.
const hv = [], frontSizes = [];
for (const seed of SEEDS) {
  const nsga = new Nsga2(120, seed);
  for (let i = 0; i < 120; i++) nsga.step();
  hv.push(nsga.hypervolume());
  frontSizes.push(nsga.front.length);
}
const hvStats = stats(hv);
console.log(`nsga2-hypervolume  ${fmt(hvStats, 0)}  (front size mean ${stats(frontSizes).mean.toFixed(1)})`);

if (process.argv.includes("--write")) {
  const data = { generated: new Date().toISOString(), seeds: SEEDS,
    node: process.version, worlds: rows, race: raceRows,
    nsga2: { hypervolumeMean: Math.round(hvStats.mean), hypervolumeSd: Math.round(hvStats.sd),
      frontSizeMean: +stats(frontSizes).mean.toFixed(1), generations: 120, population: 120 } };
  writeFileSync(new URL("../docs/benchmarks.json", import.meta.url), JSON.stringify(data, null, 2) + "\n");
  const md = `# Public benchmarks — بنچمارک عمومی

Seeded, reproducible results. Re-run: \`npm run benchmark:write\`
(seeds ${SEEDS.join(", ")}; Node ${process.version}; generated ${data.generated.slice(0, 10)}).

## Worlds (mean ± sd over ${SEEDS.length} seeds)

| Problem | Generations | Population | Result (mean ± sd) | Min | Max | ms/run |
|---|---:|---:|---:|---:|---:|---:|
${rows.map((r) => `| ${r.problem} | ${r.generations} | ${r.population} | ${r.mean} ± ${r.sd} | ${r.min} | ${r.max} | ${r.msPerRun} |`).join("\n")}

Lower is better for tsp-route-length, rastrigin-f (global min 0) and
car-lap-seconds; higher is better for the rest. Knapsack best known value is 192.

## Algorithm race (knapsack, equal 12,000-evaluation budget)

| Method | Value (mean ± sd) | Min | Max |
|---|---:|---:|---:|
${raceRows.map((r) => `| ${r.racer} | ${r.mean} ± ${r.sd} | ${r.min} | ${r.max} |`).join("\n")}

## NSGA-II multi-objective knapsack

120 generations, population 120: hypervolume **${data.nsga2.hypervolumeMean} ± ${data.nsga2.hypervolumeSd}**,
Pareto front size mean **${data.nsga2.frontSizeMean}** unique objective vectors.
`;
  writeFileSync(new URL("../docs/BENCHMARKS.md", import.meta.url), md);
  console.log("wrote docs/BENCHMARKS.md + docs/benchmarks.json");
}
