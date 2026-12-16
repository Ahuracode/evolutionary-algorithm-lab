import { Rng } from "./rng.js";
import { ITEMS } from "./problems.js";

/** Stage 2 (v3): multi-objective knapsack — maximise value, minimise
 * weight and volume — solved with NSGA-II-lite: fast nondominated
 * sorting + crowding distance + rank/crowding tournament. */
export interface Objectives { value: number; weight: number; volume: number; }
export interface ParetoIndividual {
  genome: boolean[]; objectives: Objectives; rank: number; crowding: number;
}
export function itemVolume(i: number): number {
  const item = ITEMS[i];
  return 1 + ((item.weight * 7 + item.value * 3 + i * 5) % 9);
}
export function objectivesOf(genome: readonly boolean[]): Objectives {
  let value = 0, weight = 0, volume = 0;
  genome.forEach((take, i) => {
    if (take) { value += ITEMS[i].value; weight += ITEMS[i].weight; volume += itemVolume(i); }
  });
  return { value, weight, volume };
}
/** Minimisation vector: [-value, weight, volume]. */
const vec = (o: Objectives): number[] => [-o.value, o.weight, o.volume];
export const PARETO_WEIGHT_CAP = 60;
export const PARETO_VOLUME_CAP = 55;
export const violation = (o: Objectives): number =>
  Math.max(0, o.weight - PARETO_WEIGHT_CAP) + Math.max(0, o.volume - PARETO_VOLUME_CAP);
/** Constrained dominance: feasible beats infeasible; among infeasible the
 * smaller cap violation wins; among feasible, Pareto dominance. */
export function dominates(a: Objectives, b: Objectives): boolean {
  const va = violation(a), vb = violation(b);
  if (va !== vb) return va < vb;
  if (va > 0) return false;
  const xa = vec(a), xb = vec(b);
  return xa.every((v, i) => v <= xb[i]) && xa.some((v, i) => v < xb[i]);
}
export function nondominatedSort(pop: ParetoIndividual[]): ParetoIndividual[][] {
  const fronts: ParetoIndividual[][] = [];
  const remaining = new Set(pop);
  while (remaining.size) {
    const front = [...remaining].filter((ind) =>
      ![...remaining].some((other) => other !== ind && dominates(other.objectives, ind.objectives)));
    const rank = fronts.length;
    front.forEach((ind) => { ind.rank = rank; remaining.delete(ind); });
    fronts.push(front);
  }
  return fronts;
}
export function crowdingDistance(front: ParetoIndividual[]): void {
  front.forEach((ind) => { ind.crowding = 0; });
  if (front.length <= 2) { front.forEach((ind) => { ind.crowding = Infinity; }); return; }
  for (let m = 0; m < 3; m++) {
    const sorted = [...front].sort((a, b) => vec(a.objectives)[m] - vec(b.objectives)[m]);
    const lo = vec(sorted[0].objectives)[m], hi = vec(sorted[sorted.length - 1].objectives)[m];
    sorted[0].crowding = Infinity;
    sorted[sorted.length - 1].crowding = Infinity;
    for (let i = 1; i < sorted.length - 1; i++) {
      if (sorted[i].crowding !== Infinity) {
        sorted[i].crowding += (vec(sorted[i + 1].objectives)[m] - vec(sorted[i - 1].objectives)[m]) / (hi - lo || 1);
      }
    }
  }
}
const better = (a: ParetoIndividual, b: ParetoIndividual): boolean =>
  a.rank < b.rank || (a.rank === b.rank && a.crowding > b.crowding);

export class Nsga2 {
  population: ParetoIndividual[] = [];
  generation = 0;
  readonly rng: Rng;
  constructor(readonly populationSize = 120, seed = 42, readonly mutationRate = 0.04) {
    this.rng = new Rng(seed);
    this.population = Array.from({ length: populationSize }, () => this.make(
      ITEMS.map(() => this.rng.next() < 0.35)));
    this.rankAll(this.population);
  }
  private make(genome: boolean[]): ParetoIndividual {
    return { genome, objectives: objectivesOf(genome), rank: 0, crowding: 0 };
  }
  private rankAll(pop: ParetoIndividual[]): void {
    for (const front of nondominatedSort(pop)) crowdingDistance(front);
  }
  get front(): ParetoIndividual[] {
    const seen = new Set<string>();
    return this.population.filter((i) => i.rank === 0)
      .sort((a, b) => a.objectives.weight - b.objectives.weight)
      .filter((i) => {
        const key = `${i.objectives.value}/${i.objectives.weight}/${i.objectives.volume}`;
        if (seen.has(key)) return false;
        seen.add(key); return true;
      });
  }
  private tournament(): ParetoIndividual {
    const a = this.rng.pick(this.population), b = this.rng.pick(this.population);
    return better(a, b) ? a : b;
  }
  step(): void {
    const children: ParetoIndividual[] = [];
    while (children.length < this.populationSize) {
      const a = this.tournament(), b = this.tournament();
      const child = a.genome.map((v, i) => (this.rng.next() < 0.5 ? v : b.genome[i]))
        .map((v) => (this.rng.next() < this.mutationRate ? !v : v));
      children.push(this.make(child));
    }
    const combined = [...this.population, ...children];
    const fronts = nondominatedSort(combined);
    const next: ParetoIndividual[] = [];
    for (const front of fronts) {
      crowdingDistance(front);
      if (next.length + front.length <= this.populationSize) next.push(...front);
      else {
        next.push(...[...front].sort((a, b) => b.crowding - a.crowding)
          .slice(0, this.populationSize - next.length));
        break;
      }
    }
    this.population = next;
    this.rankAll(this.population);
    this.generation++;
  }
  /** 2-D hypervolume of the front in (weight, value) vs reference point. */
  hypervolume(refWeight = 90, refValue = 0): number {
    const pts = this.front.map((i) => i.objectives)
      .filter((o) => o.weight < refWeight && o.value > refValue)
      .sort((a, b) => a.weight - b.weight);
    let hv = 0, bestValue = refValue;
    for (let i = pts.length - 1; i >= 0; i--) {
      if (pts[i].value > bestValue) {
        hv += (refWeight - pts[i].weight) * (pts[i].value - bestValue);
        bestValue = pts[i].value;
      }
    }
    return hv;
  }
}
