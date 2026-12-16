import type { Problem } from "./ga.js";
import type { Rng } from "./rng.js";

/* ---------- 1. Creatures: evolve racing foxes/giraffes ---------- */
export interface Creature { speed: number; stamina: number; agility: number; size: number; hue: number; }
export const creatureProblem: Problem<Creature> = {
  randomGenome: (rng) => ({ speed: rng.next(), stamina: rng.next(), agility: rng.next(), size: rng.next(), hue: rng.int(0, 360) }),
  fitness: (c) => {
    const race = c.speed * 0.42 + c.stamina * 0.28 + c.agility * 0.22;
    const balance = 1 - Math.abs(c.size - 0.55) * 0.5; // too big or too small hurts
    const synergy = Math.min(c.speed, c.stamina) * 0.18;
    return race * balance + synergy;
  },
  crossover: (a, b, rng) => ({
    speed: rng.next() < 0.5 ? a.speed : b.speed, stamina: rng.next() < 0.5 ? a.stamina : b.stamina,
    agility: rng.next() < 0.5 ? a.agility : b.agility, size: rng.next() < 0.5 ? a.size : b.size,
    hue: rng.next() < 0.5 ? a.hue : b.hue,
  }),
  mutate: (c, rate, rng) => {
    const m = (v: number) => Math.min(1, Math.max(0, v + (rng.next() < rate ? rng.gaussian() * 0.12 : 0)));
    return { speed: m(c.speed), stamina: m(c.stamina), agility: m(c.agility), size: m(c.size),
      hue: (c.hue + (rng.next() < rate ? rng.int(-30, 31) : 0) + 360) % 360 };
  },
  clone: (c) => ({ ...c }),
};

/* ---------- 2. TSP: shortest route through Iranian cities ---------- */
export interface City { fa: string; en: string; x: number; y: number; }
export const CITIES: City[] = [
  { fa: "تهران", en: "Tehran", x: 52, y: 30 }, { fa: "مشهد", en: "Mashhad", x: 82, y: 24 },
  { fa: "اصفهان", en: "Isfahan", x: 50, y: 48 }, { fa: "شیراز", en: "Shiraz", x: 48, y: 68 },
  { fa: "تبریز", en: "Tabriz", x: 22, y: 16 }, { fa: "اهواز", en: "Ahvaz", x: 32, y: 62 },
  { fa: "قم", en: "Qom", x: 50, y: 38 }, { fa: "کرمان", en: "Kerman", x: 68, y: 62 },
  { fa: "رشت", en: "Rasht", x: 42, y: 20 }, { fa: "یزد", en: "Yazd", x: 60, y: 50 },
  { fa: "بندرعباس", en: "Bandar Abbas", x: 62, y: 84 }, { fa: "زاهدان", en: "Zahedan", x: 88, y: 66 },
  { fa: "کرمانشاه", en: "Kermanshah", x: 26, y: 38 }, { fa: "ساری", en: "Sari", x: 58, y: 22 },
];
export function routeLength(route: readonly number[]): number {
  let d = 0;
  for (let i = 0; i < route.length; i++) {
    const a = CITIES[route[i]], b = CITIES[route[(i + 1) % route.length]];
    d += Math.hypot(a.x - b.x, a.y - b.y);
  }
  return d;
}
export const tspProblem: Problem<number[]> = {
  randomGenome: (rng) => rng.shuffle(CITIES.map((_, i) => i)),
  fitness: (r) => 1000 / routeLength(r),
  crossover: (a, b, rng) => { // order crossover (OX)
    const n = a.length, i = rng.int(0, n), j = rng.int(i, n);
    const child = new Array<number>(n).fill(-1);
    for (let k = i; k <= j; k++) child[k] = a[k];
    let pos = (j + 1) % n;
    for (let k = 0; k < n; k++) { const v = b[(j + 1 + k) % n]; if (!child.includes(v)) { child[pos] = v; pos = (pos + 1) % n; } }
    return child;
  },
  mutate: (r, rate, rng) => { const c = [...r]; if (rng.next() < rate * 4) { const i = rng.int(0, c.length), j = rng.int(0, c.length); [c[i], c[j]] = [c[j], c[i]]; } return c; },
  clone: (r) => [...r],
};

/* ---------- 3. Text: evolve a target phrase ---------- */
export const TARGET = "EVOLUTION FINDS A WAY";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ ";
export const textProblem: Problem<string> = {
  randomGenome: (rng) => Array.from({ length: TARGET.length }, () => ALPHABET[rng.int(0, ALPHABET.length)]).join(""),
  fitness: (s) => [...s].filter((ch, i) => ch === TARGET[i]).length / TARGET.length,
  crossover: (a, b, rng) => [...a].map((ch, i) => (rng.next() < 0.5 ? ch : b[i])).join(""),
  mutate: (s, rate, rng) => [...s].map((ch) => (rng.next() < rate ? ALPHABET[rng.int(0, ALPHABET.length)] : ch)).join(""),
  clone: (s) => s,
};
