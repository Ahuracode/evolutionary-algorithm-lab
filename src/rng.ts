/** Deterministic seeded RNG (mulberry32) so every run is reproducible. */
export class Rng {
  private state: number;
  constructor(seed = 42) { this.state = seed >>> 0 || 1; }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number { return min + this.next() * (max - min); }
  int(min: number, maxExclusive: number): number { return min + Math.floor(this.next() * (maxExclusive - min)); }
  pick<T>(arr: readonly T[]): T { return arr[this.int(0, arr.length)]; }
  shuffle<T>(arr: T[]): T[] { for (let i = arr.length - 1; i > 0; i--) { const j = this.int(0, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  gaussian(): number { const u = Math.max(this.next(), 1e-9); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.next()); }
  /** v2: expose/restore state for run export/import. */
  getState(): number { return this.state >>> 0; }
  setState(state: number): void { this.state = state >>> 0 || 1; }
}
