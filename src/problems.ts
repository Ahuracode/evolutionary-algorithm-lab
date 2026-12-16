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

/* ---------- 4. Knapsack: pack maximum value under a weight cap ---------- */
export interface Item { fa: string; en: string; weight: number; value: number; hue: number; }
export const KNAPSACK_CAPACITY = 60;
export const ITEMS: Item[] = [
  ["کتاب", "Book", 6, 14], ["لپ‌تاپ", "Laptop", 12, 38], ["دوربین", "Camera", 9, 30],
  ["چادر", "Tent", 14, 26], ["غذا", "Food", 8, 16], ["آب", "Water", 10, 18],
  ["طناب", "Rope", 5, 11], ["چراغ", "Lamp", 4, 12], ["نقشه", "Map", 2, 9],
  ["قطب‌نما", "Compass", 2, 10], ["پتو", "Blanket", 9, 15], ["ابزار", "Tools", 11, 24],
  ["دارو", "Medicine", 3, 17], ["رادیو", "Radio", 6, 15], ["دوربین دوچشمی", "Binoculars", 7, 19],
  ["کفش اضافه", "Spare shoes", 8, 12], ["باتری", "Battery", 5, 14], ["چاقو", "Knife", 3, 10],
  ["کیسه‌خواب", "Sleeping bag", 13, 22], ["اجاق", "Stove", 10, 20], ["عسل", "Honey", 4, 9],
  ["چای", "Tea", 2, 7], ["دفترچه", "Notebook", 3, 8], ["گیتار", "Guitar", 15, 28],
].map(([fa, en, weight, value], i) => ({
  fa: fa as string, en: en as string, weight: weight as number,
  value: value as number, hue: (i * 47) % 360,
}));
export function knapsackTotals(genome: readonly boolean[]): { weight: number; value: number } {
  let weight = 0, value = 0;
  genome.forEach((take, i) => { if (take) { weight += ITEMS[i].weight; value += ITEMS[i].value; } });
  return { weight, value };
}
export const knapsackProblem: Problem<boolean[]> = {
  randomGenome: (rng) => ITEMS.map(() => rng.next() < 0.35),
  fitness: (g) => {
    const { weight, value } = knapsackTotals(g);
    return weight <= KNAPSACK_CAPACITY ? value : value - (weight - KNAPSACK_CAPACITY) * 8;
  },
  crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
  mutate: (g, rate, rng) => g.map((v) => (rng.next() < rate ? !v : v)),
  clone: (g) => [...g],
};

/* ---------- 5. Landscape: Rastrigin / Ackley function optimisation ---------- */
export type LandscapeKind = "rastrigin" | "ackley";
export function landscapeValue(kind: LandscapeKind, x: number, y: number): number {
  if (kind === "rastrigin") {
    return 20 + x * x - 10 * Math.cos(2 * Math.PI * x) + y * y - 10 * Math.cos(2 * Math.PI * y);
  }
  return -20 * Math.exp(-0.2 * Math.sqrt(0.5 * (x * x + y * y)))
    - Math.exp(0.5 * (Math.cos(2 * Math.PI * x) + Math.cos(2 * Math.PI * y))) + Math.E + 20;
}
export function makeLandscapeProblem(kind: LandscapeKind): Problem<number[]> {
  const bound = kind === "rastrigin" ? 5.12 : 5;
  const clamp = (v: number) => Math.min(bound, Math.max(-bound, v));
  return {
    randomGenome: (rng) => [rng.range(-bound, bound), rng.range(-bound, bound)],
    fitness: ([x, y]) => -landscapeValue(kind, x, y),
    crossover: (a, b, rng) => {
      const t = rng.next();
      return [a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t)];
    },
    mutate: (g, rate, rng) => g.map((v) =>
      clamp(v + (rng.next() < rate * 3 ? rng.gaussian() * 0.55 : 0))),
    clone: (g) => [...g],
  };
}
export const rastriginProblem = makeLandscapeProblem("rastrigin");

/* ---------- 6. Image: evolve translucent ellipses toward a target scene ---------- */
export interface Blob { x: number; y: number; rx: number; ry: number; hue: number; alpha: number; }
export const IMAGE_BLOBS = 26;
/** Target scene as a hue field: sky, sun, mountains, meadow, house. */
export function targetHue(x: number, y: number): number {
  if (Math.hypot(x - 0.78, y - 0.2) < 0.13) return 45;              // sun
  if (x > 0.58 && x < 0.74 && y > 0.52 && y < 0.78) return 18;       // house
  if (y > 0.72) return 120;                                          // meadow
  if (y > 0.45 + 0.18 * Math.abs(x - 0.3)) return 260;               // mountains
  return 205;                                                        // sky
}
function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d) / 180;
}
const SAMPLES: Array<[number, number]> = [];
for (let i = 0; i < 28; i++) for (let j = 0; j < 18; j++) {
  SAMPLES.push([(i + 0.5) / 28, (j + 0.5) / 18]);
}
export const imageProblem: Problem<Blob[]> = {
  randomGenome: (rng) => Array.from({ length: IMAGE_BLOBS }, () => ({
    x: rng.next(), y: rng.next(), rx: rng.range(0.05, 0.3), ry: rng.range(0.04, 0.22),
    hue: rng.int(0, 360), alpha: rng.range(0.35, 0.9),
  })),
  fitness: (blobs) => {
    let error = 0;
    for (const [x, y] of SAMPLES) {
      let hue = 0, weight = 0;
      for (const b of blobs) {
        const d = ((x - b.x) / b.rx) ** 2 + ((y - b.y) / b.ry) ** 2;
        if (d < 1) { const w = b.alpha * (1 - d); hue += b.hue * w; weight += w; }
      }
      const painted = weight > 0.02 ? hue / weight : 0;
      error += weight > 0.02 ? hueDistance(painted, targetHue(x, y)) : 0.65;
    }
    return 1 - error / SAMPLES.length;
  },
  crossover: (a, b, rng) => a.map((v, i) => ({ ...(rng.next() < 0.5 ? v : b[i]) })),
  mutate: (blobs, rate, rng) => blobs.map((b) => {
    if (rng.next() >= rate * 2) return { ...b };
    const j = (v: number, s: number) => v + rng.gaussian() * s;
    return {
      x: Math.min(1, Math.max(0, j(b.x, 0.06))), y: Math.min(1, Math.max(0, j(b.y, 0.06))),
      rx: Math.min(0.45, Math.max(0.02, j(b.rx, 0.03))),
      ry: Math.min(0.35, Math.max(0.02, j(b.ry, 0.03))),
      hue: (b.hue + rng.gaussian() * 28 + 360) % 360,
      alpha: Math.min(1, Math.max(0.15, j(b.alpha, 0.08))),
    };
  }),
  clone: (blobs) => blobs.map((b) => ({ ...b })),
};

/* ---------- 7. Neuroevolution: tiny neural nets steering to food ---------- */
export const NEURO_INPUTS = 4, NEURO_HIDDEN = 6, NEURO_OUTPUTS = 2;
export const NEURO_GENES =
  NEURO_INPUTS * NEURO_HIDDEN + NEURO_HIDDEN + NEURO_HIDDEN * NEURO_OUTPUTS + NEURO_OUTPUTS;
/** Deterministic arena: creature steers with its net, eats respawning food. */
export function simulateNeuro(weights: readonly number[], steps = 220): {
  fitness: number; eaten: number; path: Array<[number, number]>; food: Array<[number, number]>;
} {
  let x = 0.5, y = 0.5, heading = 0, eaten = 0;
  const foods: Array<[number, number]> = [
    [0.82, 0.25], [0.2, 0.3], [0.7, 0.8], [0.3, 0.75], [0.55, 0.45], [0.9, 0.65],
  ];
  let fi = 0;
  const path: Array<[number, number]> = [[x, y]];
  const w = (i: number) => weights[i] ?? 0;
  for (let s = 0; s < steps; s++) {
    const [fx, fy] = foods[fi % foods.length];
    const dx = fx - x, dy = fy - y;
    const dist = Math.hypot(dx, dy) || 1e-9;
    const inputs = [dx, dy, Math.sin(heading), Math.cos(heading)];
    const hidden: number[] = [];
    for (let h = 0; h < NEURO_HIDDEN; h++) {
      let sum = w(NEURO_INPUTS * NEURO_HIDDEN + h);
      for (let i = 0; i < NEURO_INPUTS; i++) sum += inputs[i] * w(i * NEURO_HIDDEN + h);
      hidden.push(Math.tanh(sum));
    }
    const outBase = NEURO_INPUTS * NEURO_HIDDEN + NEURO_HIDDEN;
    const outputs: number[] = [];
    for (let o = 0; o < NEURO_OUTPUTS; o++) {
      let sum = w(outBase + NEURO_HIDDEN * NEURO_OUTPUTS + o);
      for (let h = 0; h < NEURO_HIDDEN; h++) sum += hidden[h] * w(outBase + h * NEURO_OUTPUTS + o);
      outputs.push(Math.tanh(sum));
    }
    heading += outputs[0] * 0.35;
    const speed = 0.006 + 0.01 * (outputs[1] * 0.5 + 0.5);
    x = Math.min(0.98, Math.max(0.02, x + Math.cos(heading) * speed));
    y = Math.min(0.98, Math.max(0.02, y + Math.sin(heading) * speed));
    if (dist < 0.045) { eaten++; fi++; }
    if (s % 4 === 0) path.push([x, y]);
  }
  const [fx, fy] = foods[fi % foods.length];
  const fitness = eaten * 2 - Math.hypot(fx - x, fy - y);
  return { fitness, eaten, path, food: foods };
}
export const neuroProblem: Problem<number[]> = {
  randomGenome: (rng) => Array.from({ length: NEURO_GENES }, () => rng.gaussian() * 0.8),
  fitness: (g) => simulateNeuro(g).fitness,
  crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
  mutate: (g, rate, rng) => g.map((v) => v + (rng.next() < rate ? rng.gaussian() * 0.35 : 0)),
  clone: (g) => [...g],
};

/* ---------- 8. Racing cars: evolve shape + engine on a track ---------- */
export interface Car { power: number; grip: number; aero: number; weight: number; gearing: number; hue: number; }
export interface TrackSector { length: number; curvature: number; }
/** Closed circuit: straights (curvature 0) and corners of varying radius. */
export const TRACK: TrackSector[] = [
  { length: 220, curvature: 0 }, { length: 90, curvature: 0.55 },
  { length: 140, curvature: 0.12 }, { length: 80, curvature: 0.8 },
  { length: 260, curvature: 0 }, { length: 110, curvature: 0.4 },
  { length: 90, curvature: 0.95 }, { length: 170, curvature: 0.18 },
  { length: 80, curvature: 0.65 }, { length: 200, curvature: 0.05 },
];
export const TRACK_LENGTH = TRACK.reduce((a, s) => a + s.length, 0);
/** Lap simulation: corner speed limited by grip+aero downforce, straights
 * by power/weight acceleration and drag; gearing trades launch vs top speed. */
export function simulateLap(car: Car): { lapTime: number; topSpeed: number; sectorSpeeds: number[] } {
  const mass = 0.65 + car.weight * 0.7;                    // heavier = slower, stabler
  const power = 90 + car.power * 320;
  const drag = 0.55 + (1 - car.aero) * 0.9 + car.weight * 0.15;
  const topSpeed = Math.sqrt(power / drag) * (0.82 + car.gearing * 0.36);
  let speed = 12, time = 0;
  const sectorSpeeds: number[] = [];
  for (const sector of TRACK) {
    const cornerLimit = sector.curvature === 0 ? topSpeed
      : Math.min(topSpeed, (9 + car.grip * 26 + car.aero * 10) / (0.35 + sector.curvature) * (0.9 + car.weight * 0.12));
    const accel = (power / mass) * 0.028 * (1.25 - car.gearing * 0.45);
    const entry = Math.min(speed, cornerLimit * 1.25);
    const exit = Math.min(cornerLimit, Math.sqrt(entry * entry + 2 * accel * sector.length));
    const avg = Math.max(6, (entry + exit) / 2);
    time += sector.length / avg;
    sectorSpeeds.push(avg);
    speed = exit;
  }
  return { lapTime: time, topSpeed, sectorSpeeds };
}
export const carProblem: Problem<Car> = {
  randomGenome: (rng) => ({ power: rng.next(), grip: rng.next(), aero: rng.next(), weight: rng.next(), gearing: rng.next(), hue: rng.int(0, 360) }),
  fitness: (c) => -simulateLap(c).lapTime,
  crossover: (a, b, rng) => {
    const blend = (x: number, y: number) => { const t = rng.next(); return x * t + y * (1 - t); };
    return { power: blend(a.power, b.power), grip: blend(a.grip, b.grip), aero: blend(a.aero, b.aero),
      weight: blend(a.weight, b.weight), gearing: blend(a.gearing, b.gearing), hue: rng.next() < 0.5 ? a.hue : b.hue };
  },
  mutate: (c, rate, rng) => {
    const m = (v: number) => Math.min(1, Math.max(0, v + (rng.next() < rate ? rng.gaussian() * 0.13 : 0)));
    return { power: m(c.power), grip: m(c.grip), aero: m(c.aero), weight: m(c.weight), gearing: m(c.gearing),
      hue: (c.hue + (rng.next() < rate ? rng.int(-30, 31) : 0) + 360) % 360 };
  },
  clone: (c) => ({ ...c }),
};
