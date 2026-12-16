// Benchmark: generations/sec and best fitness per problem (seeded).
import { GeneticAlgorithm, defaultConfig } from "../dist/ga.js";
import { creatureProblem, tspProblem, textProblem, knapsackProblem,
  rastriginProblem, imageProblem, neuroProblem } from "../dist/problems.js";
const cases = [
  ["creatures", creatureProblem, 80, 0.08], ["tsp", tspProblem, 120, 0.05],
  ["text", textProblem, 200, 0.03], ["knapsack", knapsackProblem, 120, 0.04],
  ["rastrigin", rastriginProblem, 140, 0.12], ["image", imageProblem, 90, 0.1],
  ["neuro", neuroProblem, 110, 0.08],
];
for (const [name, problem, pop, mut] of cases) {
  const ga = new GeneticAlgorithm(problem, { ...defaultConfig, populationSize: pop, mutationRate: mut, seed: 42 });
  const t0 = performance.now();
  const gens = 200;
  for (let i = 0; i < gens; i++) ga.step();
  const ms = performance.now() - t0;
  console.log(`${name.padEnd(11)} best=${ga.best.fitness.toFixed(4)}  ${gens} gens in ${ms.toFixed(0)}ms  (${(gens / (ms / 1000)).toFixed(0)} gen/s)`);
}
