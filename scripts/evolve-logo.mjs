#!/usr/bin/env node
/** Seeded logo evolution: export the top-6 SVG candidates + a JSON report.
 *  Usage: npm run build && node scripts/evolve-logo.mjs [outDir] [seed] [generations] [population]
 */
import fs from "node:fs";
import path from "node:path";
import { evolveLogos } from "../dist/logo.js";

const outDir = process.argv[2] ?? "docs/logo-candidates";
const seed = Number(process.argv[3] ?? 42);
const generations = Number(process.argv[4] ?? 160);
const population = Number(process.argv[5] ?? 140);
const result = evolveLogos(seed, generations, population);
fs.mkdirSync(outDir, { recursive: true });
for (const c of result.candidates) {
  fs.writeFileSync(path.join(outDir, `candidate-${c.rank}.svg`), c.svg);
}
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify({
  seed: result.seed, populationSize: result.populationSize,
  generations: result.generations, initialBest: result.initialBest,
  bestFitness: result.bestFitness,
  candidates: result.candidates.map(({ rank, fitness, parts, genome }) =>
    ({ rank, fitness, parts, genome })),
}, null, 2));
console.log(
  `seed=${seed} pop=${population} gens=${generations} ` +
  `initialBest=${result.initialBest.toFixed(3)} best=${result.bestFitness.toFixed(3)} ` +
  `candidates=${result.candidates.map((c) => c.fitness.toFixed(3)).join(",")} -> ${outDir}`,
);
