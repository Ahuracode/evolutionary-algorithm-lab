#!/usr/bin/env node
/** Multi-island quality-diversity logo evolution.
 * Usage: npm run build && node scripts/evolve-logo.mjs [outDir] [seed] [generations] [population]
 * Exports 12 distinct SVG candidates, a contact sheet SVG and report.json
 * with Pareto objectives and diversity metrics vs the v6 shortlist.
 */
import fs from "node:fs";
import path from "node:path";
import { evolveLogoSeeds } from "../dist/logo.js";

const outDir = process.argv[2] ?? "docs/logo-candidates";
const seed = Number(process.argv[3] ?? 42);
const generations = Number(process.argv[4] ?? 180);
const population = Number(process.argv[5] ?? 180);
const result = evolveLogoSeeds([seed, 7, 2026], generations, population);
fs.mkdirSync(outDir, { recursive: true });
for (const c of result.candidates) {
  fs.writeFileSync(path.join(outDir, `candidate-${c.rank}.svg`), c.svg);
}
// Contact sheet: 4x3 nested candidate marks with rank/layout labels.
const cell = 300, cols = 4, rows = 3;
const cells = result.candidates.map((c, i) => {
  const x = (i % cols) * cell, y = Math.floor(i / cols) * (cell + 34);
  const inner = c.svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return `<g transform="translate(${x + 18} ${y + 8}) scale(0.66)">${inner}</g>` +
    `<text x="${x + cell / 2}" y="${y + cell + 22}" text-anchor="middle" ` +
    `font-family="system-ui" font-size="14" fill="#18273a">` +
    `#${c.rank} ${c.layout} · ${c.fitness.toFixed(3)} · novelty ${c.novelty.toFixed(2)}</text>`;
}).join("");
fs.writeFileSync(path.join(outDir, "candidates-sheet.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * cell} ${rows * (cell + 34)}">` +
  `<rect width="100%" height="100%" fill="#ffffff"/>${cells}</svg>`);
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify({
  seed: result.seed, populationSize: result.populationSize,
  generations: result.generations, initialBest: result.initialBest,
  bestFitness: result.bestFitness, archiveSize: result.archiveSize,
  diversity: result.diversity,
  candidates: result.candidates.map(({ rank, fitness, parts, objectives,
    genome, layout, novelty, island }) =>
    ({ rank, fitness, parts, objectives, genome, layout, novelty, island })),
}, null, 2));
console.log(
  `seed=${seed} pop=${population} gens=${generations} ` +
  `initialBest=${result.initialBest.toFixed(3)} best=${result.bestFitness.toFixed(3)} ` +
  `meanPairwise=${result.diversity.meanPairwiseDistance.toFixed(3)} ` +
  `minPairwise=${result.diversity.minPairwiseDistance.toFixed(3)} ` +
  `layouts=${JSON.stringify(result.diversity.layoutCounts)} -> ${outDir}`,
);
