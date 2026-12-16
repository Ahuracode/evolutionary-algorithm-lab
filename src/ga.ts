import { Rng } from "./rng.js";

export type SelectionKind = "tournament" | "roulette";
export interface Individual<G> { genome: G; fitness: number; }
export interface GaConfig {
  populationSize: number; mutationRate: number; crossoverRate: number;
  elitism: number; selection: SelectionKind; tournamentSize: number; seed: number;
  islands: number; migrationInterval: number; adaptiveMutation: boolean;
}
export interface Problem<G> {
  randomGenome(rng: Rng): G;
  fitness(genome: G): number;
  crossover(a: G, b: G, rng: Rng): G;
  mutate(genome: G, rate: number, rng: Rng): G;
  clone(genome: G): G;
}
export interface GenerationStats {
  generation: number; best: number; average: number; worst: number;
  diversity: number; mutationRate: number;
}
export interface HallEntry<G> { generation: number; fitness: number; genome: G; }
export interface Snapshot<G> { generation: number; fitness: number; genome: G; }
export interface RunExport<G> {
  version: 2; config: GaConfig; generation: number; rngState: number;
  population: G[]; history: GenerationStats[]; hallOfFame: HallEntry<G>[];
}
export const defaultConfig: GaConfig = {
  populationSize: 80, mutationRate: 0.08, crossoverRate: 0.85,
  elitism: 4, selection: "tournament", tournamentSize: 4, seed: 42,
  islands: 1, migrationInterval: 12, adaptiveMutation: false,
};
const MAX_SNAPSHOTS = 600;
const HALL_SIZE = 10;

/**
 * Generic GA engine v2: island model with ring migration, adaptive
 * mutation, hall of fame, per-generation snapshots for replay, and
 * full run export/import — plus elitism, tournament/roulette
 * selection and seeded reproducibility.
 */
export class GeneticAlgorithm<G> {
  population: Individual<G>[] = [];
  generation = 0;
  history: GenerationStats[] = [];
  hallOfFame: HallEntry<G>[] = [];
  snapshots: Snapshot<G>[] = [];
  readonly rng: Rng;
  private stagnant = 0;
  private lastBest = -Infinity;

  constructor(readonly problem: Problem<G>, readonly config: GaConfig) {
    this.config = { ...defaultConfig, ...config };
    this.rng = new Rng(config.seed);
    this.reset();
  }
  reset(): void {
    this.generation = 0; this.history = []; this.hallOfFame = [];
    this.snapshots = []; this.stagnant = 0; this.lastBest = -Infinity;
    this.population = Array.from({ length: this.config.populationSize },
      () => this.evaluate(this.problem.randomGenome(this.rng)));
    this.record(this.config.mutationRate);
  }
  private evaluate(genome: G): Individual<G> {
    return { genome, fitness: this.problem.fitness(genome) };
  }
  get best(): Individual<G> {
    return this.population.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  }
  private islandRanges(): Array<[number, number]> {
    const n = Math.max(1, Math.min(this.config.islands, this.population.length));
    const ranges: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      ranges.push([Math.floor((i * this.population.length) / n),
        Math.floor(((i + 1) * this.population.length) / n)]);
    }
    return ranges;
  }
  private select(pool: Individual<G>[]): Individual<G> {
    if (this.config.selection === "roulette") {
      const min = Math.min(...pool.map((i) => i.fitness));
      const weights = pool.map((i) => i.fitness - min + 1e-9);
      let r = this.rng.next() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) return pool[i];
      }
      return pool[pool.length - 1];
    }
    let winner = this.rng.pick(pool);
    for (let i = 1; i < this.config.tournamentSize; i++) {
      const c = this.rng.pick(pool);
      if (c.fitness > winner.fitness) winner = c;
    }
    return winner;
  }
  effectiveMutationRate(): number {
    if (!this.config.adaptiveMutation) return this.config.mutationRate;
    const last = this.history[this.history.length - 1];
    const dBoost = last && last.diversity < 0.02 ? 2.5 : last && last.diversity < 0.05 ? 1.6 : 1;
    const sBoost = this.stagnant >= 25 ? 2 : this.stagnant >= 12 ? 1.4 : 1;
    return Math.min(0.6, this.config.mutationRate * dBoost * sBoost);
  }
  step(): GenerationStats {
    const rate = this.effectiveMutationRate();
    const ranges = this.islandRanges();
    const next: Individual<G>[] = new Array(this.population.length);
    for (const [start, end] of ranges) {
      const pool = this.population.slice(start, end);
      const sorted = [...pool].sort((a, b) => b.fitness - a.fitness);
      const elites = Math.min(this.config.elitism, pool.length);
      let idx = start;
      for (let e = 0; e < elites; e++) {
        next[idx++] = this.evaluate(this.problem.clone(sorted[e].genome));
      }
      while (idx < end) {
        const a = this.select(pool), b = this.select(pool);
        let child = this.rng.next() < this.config.crossoverRate
          ? this.problem.crossover(a.genome, b.genome, this.rng)
          : this.problem.clone(a.genome);
        child = this.problem.mutate(child, rate, this.rng);
        next[idx++] = this.evaluate(child);
      }
    }
    this.population = next;
    this.generation++;
    if (ranges.length > 1 &&
        this.generation % Math.max(1, this.config.migrationInterval) === 0) {
      const champions = ranges.map(([s, e]) =>
        this.population.slice(s, e).reduce((a, b) => (b.fitness > a.fitness ? b : a)));
      ranges.forEach(([s, e], i) => {
        const donor = champions[(i + ranges.length - 1) % ranges.length];
        let worstIdx = s;
        for (let k = s; k < e; k++) {
          if (this.population[k].fitness < this.population[worstIdx].fitness) worstIdx = k;
        }
        this.population[worstIdx] = this.evaluate(this.problem.clone(donor.genome));
      });
    }
    return this.record(rate);
  }
  private record(rate: number): GenerationStats {
    const fits = this.population.map((i) => i.fitness);
    const best = Math.max(...fits), worst = Math.min(...fits);
    const average = fits.reduce((a, b) => a + b, 0) / fits.length;
    const variance = fits.reduce((a, f) => a + (f - average) ** 2, 0) / fits.length;
    const diversity = Math.sqrt(variance) / (Math.abs(average) + (best - worst) + 1e-9);
    const stats: GenerationStats = {
      generation: this.generation, best, average, worst, diversity, mutationRate: rate,
    };
    this.history.push(stats);
    if (best > this.lastBest + 1e-12) { this.lastBest = best; this.stagnant = 0; }
    else this.stagnant++;
    const champ = this.best;
    this.snapshots.push({ generation: this.generation, fitness: champ.fitness,
      genome: this.problem.clone(champ.genome) });
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
    if (!this.hallOfFame.some((h) => Math.abs(h.fitness - champ.fitness) < 1e-12)) {
      this.hallOfFame.push({ generation: this.generation, fitness: champ.fitness,
        genome: this.problem.clone(champ.genome) });
      this.hallOfFame.sort((a, b) => b.fitness - a.fitness);
      this.hallOfFame = this.hallOfFame.slice(0, HALL_SIZE);
    }
    return stats;
  }
  exportRun(): RunExport<G> {
    return {
      version: 2, config: { ...this.config }, generation: this.generation,
      rngState: this.rng.getState(),
      population: this.population.map((i) => this.problem.clone(i.genome)),
      history: [...this.history],
      hallOfFame: this.hallOfFame.map((h) => ({ ...h, genome: this.problem.clone(h.genome) })),
    };
  }
  importRun(data: RunExport<G>): void {
    if (data.version !== 2) throw new Error(`unsupported run version: ${data.version}`);
    Object.assign(this.config, data.config);
    this.generation = data.generation;
    this.rng.setState(data.rngState);
    this.population = data.population.map((g) => this.evaluate(this.problem.clone(g)));
    this.history = [...data.history];
    this.hallOfFame = data.hallOfFame.map((h) => ({ ...h, genome: this.problem.clone(h.genome) }));
    this.snapshots = [{ generation: this.generation, fitness: this.best.fitness,
      genome: this.problem.clone(this.best.genome) }];
    this.lastBest = this.best.fitness;
    this.stagnant = 0;
  }
}
