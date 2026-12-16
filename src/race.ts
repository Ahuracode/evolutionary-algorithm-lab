import { GeneticAlgorithm, defaultConfig } from "./ga.js";
import { Rng } from "./rng.js";
import { ITEMS, KNAPSACK_CAPACITY, knapsackProblem, knapsackTotals } from "./problems.js";

/** Stage 1 (v3): algorithm race — GA vs greedy vs random vs simulated
 * annealing on the SAME knapsack, same evaluation budget, same seed. */
export type RacerKind = "ga" | "greedy" | "random" | "annealing";
export interface RacePoint { evaluations: number; best: number; }
export interface RacerResult {
  kind: RacerKind; genome: boolean[]; value: number; weight: number;
  evaluations: number; series: RacePoint[];
}
export interface RaceResult { budget: number; seed: number; racers: RacerResult[]; winner: RacerKind; }

const score = (g: readonly boolean[]): number => {
  const { weight, value } = knapsackTotals(g);
  return weight <= KNAPSACK_CAPACITY ? value : value - (weight - KNAPSACK_CAPACITY) * 8;
};
function finish(kind: RacerKind, genome: boolean[], evaluations: number, series: RacePoint[]): RacerResult {
  const { weight, value } = knapsackTotals(genome);
  return { kind, genome, value: weight <= KNAPSACK_CAPACITY ? value : score(genome), weight, evaluations, series };
}

export function runRace(seed = 42, budget = 12000): RaceResult {
  const racers: RacerResult[] = [];

  // GA: population 100, generations = budget/100.
  {
    const pop = 100, gens = Math.max(1, Math.floor(budget / pop));
    const ga = new GeneticAlgorithm(knapsackProblem,
      { ...defaultConfig, populationSize: pop, mutationRate: 0.04, seed });
    const series: RacePoint[] = [{ evaluations: pop, best: score(ga.best.genome) }];
    for (let g = 1; g < gens; g++) {
      ga.step();
      series.push({ evaluations: pop * (g + 1), best: score(ga.best.genome) });
    }
    racers.push(finish("ga", [...ga.best.genome], pop * gens, series));
  }

  // Greedy: value/weight ratio, then best single swap improvements counted
  // as evaluations so the budget comparison stays honest.
  {
    const order = ITEMS.map((item, i) => ({ i, ratio: item.value / item.weight }))
      .sort((a, b) => b.ratio - a.ratio);
    const genome = ITEMS.map(() => false);
    const series: RacePoint[] = [];
    let evals = 0, weight = 0;
    for (const { i } of order) {
      evals++;
      if (weight + ITEMS[i].weight <= KNAPSACK_CAPACITY) { genome[i] = true; weight += ITEMS[i].weight; }
      series.push({ evaluations: evals, best: score(genome) });
    }
    // Local search: try every 1-for-1 swap until budget or no improvement.
    let improved = true;
    while (improved && evals < budget) {
      improved = false;
      outer: for (let out = 0; out < ITEMS.length; out++) {
        if (!genome[out]) continue;
        for (let inn = 0; inn < ITEMS.length; inn++) {
          if (genome[inn] || evals >= budget) continue;
          const trial = [...genome]; trial[out] = false; trial[inn] = true;
          evals++;
          if (score(trial) > score(genome)) {
            genome[out] = false; genome[inn] = true; improved = true;
            series.push({ evaluations: evals, best: score(genome) });
            break outer;
          }
        }
      }
    }
    series.push({ evaluations: budget, best: score(genome) });
    racers.push(finish("greedy", genome, evals, series));
  }

  // Random search: uniform bitmasks, keep the best.
  {
    const rng = new Rng(seed + 101);
    let best: boolean[] = ITEMS.map(() => false), bestScore = -Infinity;
    const series: RacePoint[] = [];
    for (let e = 1; e <= budget; e++) {
      const g = ITEMS.map(() => rng.next() < 0.35);
      const s = score(g);
      if (s > bestScore) { bestScore = s; best = g; }
      if (e % 200 === 0 || e === budget) series.push({ evaluations: e, best: bestScore });
    }
    racers.push(finish("random", best, budget, series));
  }

  // Simulated annealing: bit flips, geometric cooling.
  {
    const rng = new Rng(seed + 202);
    let current = ITEMS.map(() => rng.next() < 0.35);
    let currentScore = score(current);
    let best = [...current], bestScore = currentScore;
    const series: RacePoint[] = [];
    for (let e = 1; e <= budget; e++) {
      const temp = 18 * Math.pow(0.0005, e / budget);
      const trial = [...current];
      const flips = rng.next() < 0.25 ? 2 : 1;
      for (let f = 0; f < flips; f++) { const i = rng.int(0, ITEMS.length); trial[i] = !trial[i]; }
      const s = score(trial);
      if (s >= currentScore || rng.next() < Math.exp((s - currentScore) / Math.max(temp, 1e-9))) {
        current = trial; currentScore = s;
      }
      if (currentScore > bestScore) { bestScore = currentScore; best = [...current]; }
      if (e % 200 === 0 || e === budget) series.push({ evaluations: e, best: bestScore });
    }
    racers.push(finish("annealing", best, budget, series));
  }

  const winner = racers.reduce((a, b) => (b.value > a.value ? b : a)).kind;
  return { budget, seed, racers, winner };
}
