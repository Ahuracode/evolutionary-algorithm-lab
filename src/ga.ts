import { Rng } from "./rng.js";

export type SelectionKind = "tournament" | "roulette";
export interface Individual<G> { genome: G; fitness: number; }
export interface GaConfig {
  populationSize: number; mutationRate: number; crossoverRate: number;
  elitism: number; selection: SelectionKind; tournamentSize: number; seed: number;
}
export interface Problem<G> {
  randomGenome(rng: Rng): G;
  fitness(genome: G): number;
  crossover(a: G, b: G, rng: Rng): G;
  mutate(genome: G, rate: number, rng: Rng): G;
  clone(genome: G): G;
}
export interface GenerationStats { generation: number; best: number; average: number; worst: number; diversity: number; }

export const defaultConfig: GaConfig = {
  populationSize: 80, mutationRate: 0.08, crossoverRate: 0.85,
  elitism: 4, selection: "tournament", tournamentSize: 4, seed: 42,
};

/** Generic, problem-agnostic genetic algorithm engine. */
export class GeneticAlgorithm<G> {
  population: Individual<G>[] = [];
  generation = 0;
  history: GenerationStats[] = [];
  readonly rng: Rng;
  constructor(readonly problem: Problem<G>, readonly config: GaConfig) {
    this.rng = new Rng(config.seed);
    this.reset();
  }
  reset(): void {
    this.generation = 0; this.history = [];
    this.population = Array.from({ length: this.config.populationSize }, () => this.evaluate(this.problem.randomGenome(this.rng)));
    this.record();
  }
  private evaluate(genome: G): Individual<G> { return { genome, fitness: this.problem.fitness(genome) }; }
  get best(): Individual<G> { return this.population.reduce((a, b) => (b.fitness > a.fitness ? b : a)); }
  private select(): Individual<G> {
    if (this.config.selection === "roulette") {
      const min = Math.min(...this.population.map((i) => i.fitness));
      const weights = this.population.map((i) => i.fitness - min + 1e-9);
      let r = this.rng.next() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return this.population[i]; }
      return this.population[this.population.length - 1];
    }
    let winner = this.rng.pick(this.population);
    for (let i = 1; i < this.config.tournamentSize; i++) {
      const c = this.rng.pick(this.population);
      if (c.fitness > winner.fitness) winner = c;
    }
    return winner;
  }
  step(): GenerationStats {
    const sorted = [...this.population].sort((a, b) => b.fitness - a.fitness);
    const next: Individual<G>[] = sorted.slice(0, this.config.elitism)
      .map((i) => this.evaluate(this.problem.clone(i.genome)));
    while (next.length < this.config.populationSize) {
      const a = this.select(), b = this.select();
      let child = this.rng.next() < this.config.crossoverRate
        ? this.problem.crossover(a.genome, b.genome, this.rng)
        : this.problem.clone(a.genome);
      child = this.problem.mutate(child, this.config.mutationRate, this.rng);
      next.push(this.evaluate(child));
    }
    this.population = next; this.generation++;
    return this.record();
  }
  private record(): GenerationStats {
    const fits = this.population.map((i) => i.fitness);
    const best = Math.max(...fits), worst = Math.min(...fits);
    const average = fits.reduce((a, b) => a + b, 0) / fits.length;
    const stats = { generation: this.generation, best, average, worst, diversity: best - worst };
    this.history.push(stats); return stats;
  }
}
