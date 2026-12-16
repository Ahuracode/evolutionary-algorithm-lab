import type { Problem } from "./ga.js";
import { Rng } from "./rng.js";

/**
 * Logo Evolution v7 — quality-diversity evolutionary design.
 *
 * v6 converged to one centred composition because every individual used the
 * same renderer and one scalar optimum. v7 separates the search into five
 * layout species (central emblem, diagonal journey, circular badge, minimal
 * line and flat geometric), scores simplicity / reference-pattern match /
 * novelty / readability as Pareto objectives, applies fitness sharing inside
 * each species, and keeps a novelty archive seeded with the v6 candidates so
 * "different from last time" is an explicit selective pressure.
 *
 * Brand constraints remain structural: graduation cap + open book + rising
 * path + stethoscope, navy-family colours, and no gene for text, a shield or
 * a heartbeat line.
 */
export interface LogoGenome {
  bookWidth: number; bookCurve: number; bookLayers: number;
  pathSteps: number; pathCurve: number; pathWidth: number;
  capSize: number; capAngle: number; capLift: number; tassel: number;
  stethoSpread: number; stethoDrop: number; chestpiece: number;
  crossSize: number; symmetry: number; spacing: number; stroke: number;
  goldShare: number; tealShare: number; navyDepth: number;
  compassSize: number; arcLaurel: number; centerStack: number;
  arrowRise: number; lineStyle: number;
  // v7 categorical / composition genes (all stored in [0,1]).
  layout: number;          // 5 layout families / species
  compassVariant: number;  // 8-point, 4-point, ring-needle, sun rays
  negativeSpace: number;   // white cuts and breathing room
  ringStyle: number;       // none, dotted arc, double ring, broken ring
  laurelDensity: number;   // laurel leaf density
  motifDominance: number;  // compass-led <-> cap/path-led
  pathStyle: number;       // steps, swoosh, arrow, dotted trail
  stethoStyle: number;     // frame, diagonal tube, badge U, minimal
  colorMode: number;       // navy/gold, navy/teal, teal/sky, mono navy
  compositionScale: number;// overall emblem scale / margin
}

export const LOGO_GENES = [
  "bookWidth", "bookCurve", "bookLayers", "pathSteps", "pathCurve", "pathWidth",
  "capSize", "capAngle", "capLift", "tassel", "stethoSpread", "stethoDrop",
  "chestpiece", "crossSize", "symmetry", "spacing", "stroke", "goldShare",
  "tealShare", "navyDepth", "compassSize", "arcLaurel", "centerStack",
  "arrowRise", "lineStyle", "layout", "compassVariant", "negativeSpace",
  "ringStyle", "laurelDensity", "motifDominance", "pathStyle", "stethoStyle",
  "colorMode", "compositionScale",
] as const satisfies readonly (keyof LogoGenome)[];

export const LOGO_LAYOUTS = [
  "central-emblem", "diagonal-journey", "circular-badge",
  "minimal-line", "flat-geometric",
] as const;
export type LogoLayout = typeof LOGO_LAYOUTS[number];
export const layoutOf = (g: LogoGenome): LogoLayout =>
  LOGO_LAYOUTS[Math.min(4, Math.floor(g.layout * 5))];
const layoutGene = (i: number) => (i + 0.5) / 5;
const category = (v: number, n: number) => Math.min(n - 1, Math.floor(v * n));

const TARGET: LogoGenome = {
  bookWidth: 0.8, bookCurve: 0.5, bookLayers: 0.34, pathSteps: 0.46,
  pathCurve: 0.5, pathWidth: 0.5, capSize: 0.62, capAngle: 0.5,
  capLift: 0.58, tassel: 0.46, stethoSpread: 0.58, stethoDrop: 0.52,
  chestpiece: 0.46, crossSize: 0.4, symmetry: 0.86, spacing: 0.68,
  stroke: 0.44, goldShare: 0.46, tealShare: 0.36, navyDepth: 0.76,
  compassSize: 0.62, arcLaurel: 0.52, centerStack: 0.84,
  arrowRise: 0.54, lineStyle: 0.58, layout: layoutGene(0),
  compassVariant: 0.12, negativeSpace: 0.58, ringStyle: 0.38,
  laurelDensity: 0.42, motifDominance: 0.55, pathStyle: 0.18,
  stethoStyle: 0.16, colorMode: 0.18, compositionScale: 0.62,
};
export const LOGO_PATTERN_PRIORS: Readonly<LogoGenome> = TARGET;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const near = (v: number, target: number, width = 0.34) =>
  Math.max(0, 1 - Math.abs(v - target) / width);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fill missing genes (old v6 genomes, UI presets, imported JSON). */
export function normalizeLogoGenome(partial: Partial<LogoGenome>): LogoGenome {
  const out = { ...TARGET };
  for (const k of LOGO_GENES) {
    const v = partial[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = clamp01(v);
  }
  return out;
}

/* -------- reference-collection feature learning (13 images) -------- */
/**
 * Feature order: symmetry, central, radial, diagonal, line, filled,
 * negativeSpace, navy, gold, teal, compass, cap, book, path, stethoscope,
 * laurel, ring, complexity.
 * Colour/symmetry/radial values were measured from cropped logo regions of
 * the 13 supplied screenshots (means: navy .439, gold .074, teal .217,
 * symmetry .925, radial .473; refs 01/02 are duplicates). Element presence
 * and composition were encoded from visual inspection. Only style features
 * are learned; no reference mark is copied.
 */
export const LOGO_FEATURE_NAMES = [
  "symmetry", "central", "radial", "diagonal", "line", "filled",
  "negativeSpace", "navy", "gold", "teal", "compass", "cap", "book",
  "path", "stethoscope", "laurel", "ring", "complexity",
] as const;
export const LOGO_REFERENCE_FEATURES: ReadonlyArray<readonly number[]> = [
  [.92,.72,.56,.45,.35,.75,.55,.53,.01,.34,.15,.85,.80,.75,.05,0,.10,.45],
  [.92,.72,.56,.45,.35,.75,.55,.53,.01,.34,.15,.85,.80,.75,.05,0,.10,.45],
  [.92,.92,.42,.08,.55,.55,.62,.41,.22,.10,.95,.05,.90,.15,0,.15,.72,.48],
  [.98,.95,.40,.03,.72,.35,.72,.08,.03,.03,.95,0,.85,.05,0,0,.78,.42],
  [.96,.90,.42,.05,.62,.45,.66,.57,.20,.08,.88,0,.90,.10,0,0,.45,.40],
  [.97,.96,.41,.02,.92,.12,.78,.05,0,.22,.95,0,.88,.05,0,0,.88,.38],
  [.96,.88,.67,.08,.58,.55,.60,.67,0,.16,.72,0,.92,.18,0,0,.42,.36],
  [.97,.94,.61,.04,.78,.30,.70,.40,.04,.24,.92,0,.86,.06,0,0,.86,.44],
  [.99,.90,.58,.03,.70,.35,.72,.20,0,.81,.28,0,.94,.12,0,0,.08,.34],
  [.73,.35,.29,.92,.30,.82,.42,.88,0,.07,.05,.10,.92,.95,0,0,0,.52],
  [.80,.42,.41,.88,.18,.88,.38,.40,.30,.16,.08,.90,.78,.92,0,0,0,.58],
  [.98,.92,.41,.04,.48,.62,.55,.61,.10,.09,.05,.88,.88,.18,0,.92,.18,.50],
  [.94,.94,.44,.03,.66,.42,.62,.42,.08,.18,.05,.08,.82,.12,.92,0,.94,.56],
];

/** Perceptual/style feature vector of a genome, in [0,1]^18. */
export function logoFeatures(g: LogoGenome): number[] {
  const layout = category(g.layout, 5);
  const central = layout === 0 ? .92 : layout === 2 ? .95 : layout === 3 ? .88 :
    layout === 4 ? .62 : .34;
  const radial = layout === 2 ? .94 : layout === 0 ? .62 :
    .25 + g.ringStyle * .35;
  const diagonal = layout === 1 ? .92 : layout === 4 ? .55 :
    .12 + g.arrowRise * .25;
  const line = layout === 3 ? .92 : .25 + g.lineStyle * .55;
  const filled = layout === 4 ? .92 : layout === 3 ? .18 :
    .45 + (1 - g.lineStyle) * .35;
  const color = category(g.colorMode, 4);
  const navyShare = color === 3 ? .88 : color === 2 ? .38 : .62;
  const goldShare = color === 0 ? .18 + g.goldShare * .22 :
    color === 3 ? .02 : .05 + g.goldShare * .1;
  const tealShare = color === 2 ? .48 : color === 1 ? .34 :
    color === 3 ? .04 : .14;
  const complexity = clamp01(
    .18 + g.bookLayers * .18 + g.pathSteps * .16 + g.laurelDensity * .18 +
    g.arcLaurel * .14 + (1 - g.negativeSpace) * .16,
  );
  return [
    layout === 1 ? .45 + g.symmetry * .3 : .62 + g.symmetry * .36,
    central, radial, diagonal, line, filled,
    .3 + g.negativeSpace * .62, navyShare, goldShare, tealShare,
    .18 + g.compassSize * .78 * (0.3 + g.motifDominance * .7),
    .22 + g.capSize * .62 * (1.08 - g.motifDominance * .42), .45 + g.bookWidth * .5,
    .3 + g.arrowRise * .45 + g.pathSteps * .25,
    (.22 + g.stethoSpread * .42 + g.chestpiece * .18) *
      (layout === 2 || layout === 1 ? 1 : .72),
    g.laurelDensity * (layout === 2 ? .95 : .65),
    layout === 2 ? .92 : g.ringStyle * .72,
    complexity,
  ].map(clamp01);
}

const FEATURE_WEIGHTS = [1,.9,.9,.9,.8,.8,.7,.7,.6,.6,1,.8,.7,.8,.8,.8,.9,.7];
const featureCache = new WeakMap<LogoGenome, number[]>();
function cachedFeatures(g: LogoGenome): number[] {
  let f = featureCache.get(g);
  if (!f) { f = logoFeatures(g); featureCache.set(g, f); }
  return f;
}
export function logoFeatureDistance(a: LogoGenome, b: LogoGenome): number {
  const fa = cachedFeatures(a), fb = cachedFeatures(b);
  let sum = 0, wsum = 0;
  for (let i = 0; i < fa.length; i++) {
    sum += FEATURE_WEIGHTS[i] * (fa[i] - fb[i]) ** 2;
    wsum += FEATURE_WEIGHTS[i];
  }
  const layoutPenalty = layoutOf(a) === layoutOf(b) ? 0 : 0.055;
  return Math.sqrt(sum / wsum + layoutPenalty);
}
export function logoGenomeDistance(a: LogoGenome, b: LogoGenome): number {
  const fa = cachedFeatures(a), fb = cachedFeatures(b);
  let fsum = 0, wsum = 0;
  for (let i = 0; i < fa.length; i++) {
    const d = fa[i] - fb[i];
    fsum += FEATURE_WEIGHTS[i] * d * d;
    wsum += FEATURE_WEIGHTS[i];
  }
  let gsum = 0;
  for (const k of LOGO_GENES) { const d = a[k] - b[k]; gsum += d * d; }
  const feature = Math.sqrt(fsum / wsum +
    (layoutOf(a) === layoutOf(b) ? 0 : 0.055));
  return clamp01(0.72 * feature + 0.55 * Math.sqrt(gsum / LOGO_GENES.length));
}
/** Distance to the nearest reference style (not to a copied drawing). */
export function logoPatternDistance(g: LogoGenome): number {
  const f = cachedFeatures(g);
  let best = Infinity;
  for (const ref of LOGO_REFERENCE_FEATURES) {
    let sum = 0, wsum = 0;
    for (let i = 0; i < f.length; i++) {
      sum += FEATURE_WEIGHTS[i] * (f[i] - ref[i]) ** 2;
      wsum += FEATURE_WEIGHTS[i];
    }
    best = Math.min(best, Math.sqrt(sum / wsum));
  }
  return best;
}

/* v6 shortlist genomes (25 genes) — novelty archive seed. */
const PREVIOUS_ROWS: number[][] = [
  [.745,.558,.374,.521,.581,.433,.673,.451,.558,.481,.640,.563,.520,.433,.640,.632,.516,.299,.586,.722,.605,.501,.814,.541,.601],
  [.747,.517,.354,.487,.584,.792,.688,.434,.552,.470,.647,.540,.521,.402,.657,.660,.515,.295,.519,.699,.607,.532,.890,.412,.591],
  [.602,.549,.374,.354,.613,.540,.647,.451,.533,.481,.646,.508,.508,.335,.696,.632,.516,.299,.336,.702,.584,.501,1,.560,.635],
  [.745,.513,.346,.696,.581,.624,.673,.495,.565,.528,.683,.563,.520,.433,.711,.632,.448,.210,.539,.722,.823,.563,.853,.419,.488],
  [.745,.558,.247,.521,.581,.606,.673,.451,.510,.554,.640,.563,.520,.560,.535,.632,.752,.236,.588,.722,.623,.384,.816,.469,.601],
  [.878,.542,.195,.458,.541,.655,.621,.451,.482,.481,.650,.563,.458,.268,.640,.632,.516,.487,.544,.722,.605,.501,.882,.543,.594],
];
const OLD_GENES = LOGO_GENES.slice(0, 25);
export const PREVIOUS_LOGO_GENOMES: LogoGenome[] = PREVIOUS_ROWS.map((row) =>
  normalizeLogoGenome(Object.fromEntries(OLD_GENES.map((k, i) => [k, row[i]]))));

export interface LogoFitnessParts {
  total: number; simplicity: number; readability: number;
  balance: number; brand: number; harmony: number; pattern: number;
  novelty: number;
}
export interface LogoObjectives {
  simplicity: number; pattern: number; novelty: number; readability: number;
}

/** Static quality/pattern score. Novelty is contextual and filled by search. */
export function logoFitnessParts(g: LogoGenome): LogoFitnessParts {
  const layout = category(g.layout, 5);
  const complexity = logoFeatures(g)[17];
  const simplicity = clamp01(
    .42 * (1 - complexity) + .2 * near(g.pathSteps, .46, .48) +
    .18 * near(g.bookLayers, .34, .5) + .2 * near(g.negativeSpace, .62, .5));
  const readability = clamp01(
    .24 * near(g.capSize, .66, .46) + .2 * near(g.bookWidth, .78, .46) +
    .2 * near(g.spacing, .64, .46) + .18 * near(g.chestpiece, .5, .48) +
    .18 * near(g.compositionScale, .66, .5) -
    (layout === 3 ? Math.max(0, .34 - g.stroke) * .35 : 0));
  const balance = clamp01(
    .36 * near(g.symmetry, layout === 1 ? .48 : .86, .5) +
    .32 * near(g.capLift, .56, .48) + .32 * near(g.motifDominance, .55, .55));
  const brand = clamp01(
    .25 * near(g.capAngle, .5, .52) + .25 * near(g.stethoSpread, .62, .48) +
    .25 * near(g.compassSize, .6, .52) + .25 * near(g.tassel, .48, .52));
  const harmony = clamp01(
    .42 * near(g.navyDepth, .74, .48) + .3 * near(g.tealShare, .42, .55) +
    .28 * near(g.goldShare, .42, .52));
  const pattern = clamp01(1 - logoPatternDistance(g) / 0.42);
  const crowding = Math.max(0, g.capSize + g.stethoSpread - 1.5) * .22;
  const total = clamp01(
    .2 * simplicity + .22 * readability + .14 * balance + .16 * brand +
    .1 * harmony + .18 * pattern - crowding);
  return { total, simplicity, readability, balance, brand, harmony, pattern, novelty: 0 };
}
export const logoFitness = (g: LogoGenome): number => logoFitnessParts(g).total;
export function logoObjectives(g: LogoGenome, novelty = 0): LogoObjectives {
  const p = logoFitnessParts(g);
  return {
    simplicity: p.simplicity, pattern: p.pattern,
    novelty: clamp01(novelty),
    readability: clamp01(.62 * p.readability + .38 * p.brand),
  };
}

/* ---------------- family presets / initialisation ---------------- */
export interface LogoPreset {
  id: LogoLayout; fa: string; en: string; genome: LogoGenome;
}
const preset = (layout: number, fa: string, en: string,
  patch: Partial<LogoGenome>): LogoPreset => ({
  id: LOGO_LAYOUTS[layout], fa, en,
  genome: normalizeLogoGenome({ ...patch, layout: layoutGene(layout) }),
});
export const LOGO_PATTERN_PRESETS: LogoPreset[] = [
  preset(0, "نشان مرکزی", "Central emblem", {
    symmetry: .94, centerStack: .92, compassSize: .78, motifDominance: .72,
    ringStyle: .42, laurelDensity: .3, pathStyle: .16, stethoStyle: .14,
    colorMode: .14, negativeSpace: .62,
  }),
  preset(1, "مسیر قطری", "Diagonal journey", {
    symmetry: .42, centerStack: .18, compassSize: .42, motifDominance: .34,
    arrowRise: .88, pathStyle: .62, stethoStyle: .38, colorMode: .38,
    capAngle: .62, negativeSpace: .55,
  }),
  preset(2, "نشان دایره‌ای", "Circular badge", {
    symmetry: .96, centerStack: .9, compassSize: .58, ringStyle: .88,
    laurelDensity: .78, arcLaurel: .82, stethoStyle: .62, colorMode: .12,
    motifDominance: .58, negativeSpace: .5,
  }),
  preset(3, "خط مینیمال", "Minimal line", {
    symmetry: .92, lineStyle: .94, stroke: .3, bookLayers: .12,
    pathSteps: .24, negativeSpace: .84, compassVariant: .38,
    stethoStyle: .86, colorMode: .88, laurelDensity: .12,
  }),
  preset(4, "هندسی تخت", "Flat geometric", {
    symmetry: .68, lineStyle: .12, stroke: .72, bookLayers: .2,
    pathSteps: .62, negativeSpace: .72, compassVariant: .12,
    pathStyle: .38, stethoStyle: .38, colorMode: .36, motifDominance: .46,
  }),
];

function randomLogo(rng: Rng, layout: number): LogoGenome {
  const base = LOGO_PATTERN_PRESETS[layout].genome;
  const wild = rng.next() < 0.24;
  const g = { ...base };
  for (const k of LOGO_GENES) {
    if (k === "layout") continue;
    g[k] = clamp01(wild ? rng.next() : base[k] + rng.gaussian() * 0.2);
  }
  g.layout = layoutGene(layout);
  return g;
}
function crossoverLogo(a: LogoGenome, b: LogoGenome, rng: Rng): LogoGenome {
  const out = { ...a };
  for (const k of LOGO_GENES) {
    if (k === "layout") { out[k] = a[k]; continue; }
    const categorical = ["compassVariant", "ringStyle", "pathStyle",
      "stethoStyle", "colorMode"].includes(k);
    out[k] = clamp01(categorical
      ? (rng.next() < .5 ? a[k] : b[k])
      : rng.next() < .45 ? (a[k] + b[k]) / 2 + rng.gaussian() * .025
        : rng.next() < .5 ? a[k] : b[k]);
  }
  return out;
}
function mutateLogo(g: LogoGenome, rate: number, rng: Rng,
  sigma = 0.085): LogoGenome {
  const out = { ...g };
  for (const k of LOGO_GENES) {
    if (k === "layout" || rng.next() >= rate) continue;
    const categorical = ["compassVariant", "ringStyle", "pathStyle",
      "stethoStyle", "colorMode"].includes(k);
    out[k] = clamp01(categorical && rng.next() < .55
      ? rng.next() : out[k] + rng.gaussian() * sigma);
  }
  return out;
}

export const logoProblem: Problem<LogoGenome> = {
  randomGenome: (rng) => randomLogo(rng, rng.int(0, 5)),
  fitness: logoFitness,
  crossover: crossoverLogo,
  mutate: (g, rate, rng) => mutateLogo(g, rate, rng),
  clone: (g) => ({ ...g }),
};

/* ---------------- SVG rendering: five distinct layout families -------- */
const f = (n: number) => Math.round(n * 10) / 10;
function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(lerp(v, pb[i], t))
    .toString(16).padStart(2, "0")).join("");
}
const GOLD = "#d9a441";
interface Palette { navy: string; teal: string; sky: string; accent: string; pale: string }
function palette(g: LogoGenome): Palette {
  const mode = category(g.colorMode, 4);
  const navy = mixHex("#16406e", "#071f42", g.navyDepth);
  if (mode === 3) return { navy, teal: "#245b8f", sky: "#7fa8c9", accent: GOLD, pale: "#e8eff6" };
  if (mode === 2) return { navy, teal: "#07958c", sky: "#22b8cf", accent: GOLD, pale: "#e6f7f5" };
  if (mode === 1) return { navy, teal: "#0e7c86", sky: "#2f9be8", accent: GOLD, pale: "#e9f4fb" };
  return { navy, teal: "#126b7d", sky: "#4b8fc4", accent: GOLD, pale: "#f6ecd7" };
}

function bookSvg(g: LogoGenome, p: Palette, cx: number, y: number,
  half: number, line: boolean, geometric = false): string {
  const curve = lerp(24, 58, g.bookCurve);
  const layers = line ? 1 : 1 + Math.round(g.bookLayers * 2);
  let out = "";
  for (let l = layers - 1; l >= 0; l--) {
    const inset = l * 13, lift = l * 9;
    const col = l === 0 ? p.navy : l === 1 ? p.teal : p.sky;
    const d = geometric
      ? `M ${f(cx - half + inset)} ${f(y - 34 - lift)} L ${f(cx)} ${f(y - 8 - lift)} L ${f(cx + half - inset)} ${f(y - 34 - lift)} L ${f(cx + half - inset - 18)} ${f(y + 24 - lift)} L ${f(cx)} ${f(y + 42 - lift)} L ${f(cx - half + inset + 18)} ${f(y + 24 - lift)} Z`
      : `M ${f(cx - half + inset)} ${f(y - 32 - lift)} Q ${f(cx - half * .48)} ${f(y + curve * .25 - lift)} ${f(cx)} ${f(y - 12 - lift)} Q ${f(cx + half * .48)} ${f(y + curve * .25 - lift)} ${f(cx + half - inset)} ${f(y - 32 - lift)} L ${f(cx + half - inset - 10)} ${f(y + 18 - lift)} Q ${f(cx + half * .44)} ${f(y + curve - lift)} ${f(cx)} ${f(y + 34 - lift)} Q ${f(cx - half * .44)} ${f(y + curve - lift)} ${f(cx - half + inset + 10)} ${f(y + 18 - lift)} Z`;
    out += line
      ? `<path d="${d}" fill="none" stroke="${p.navy}" stroke-width="${f(lerp(3.5, 6, g.stroke))}" stroke-linejoin="round"/>`
      : `<path d="${d}" fill="${col}"/>`;
  }
  if (!line) {
    out += `<path d="M ${f(cx - half + 20)} ${f(y - 22)} Q ${f(cx - half * .46)} ${f(y + 10)} ${f(cx)} ${f(y - 4)} Q ${f(cx + half * .46)} ${f(y + 10)} ${f(cx + half - 20)} ${f(y - 22)} L ${f(cx + half - 30)} ${f(y + 9)} Q ${f(cx + half * .42)} ${f(y + curve * .78)} ${f(cx)} ${f(y + 23)} Q ${f(cx - half * .42)} ${f(y + curve * .78)} ${f(cx - half + 30)} ${f(y + 9)} Z" fill="#ffffff"/>`;
  }
  out += `<path d="M ${f(cx - half + 42)} ${f(y + 1)} Q ${f(cx - half * .42)} ${f(y + 20)} ${f(cx - 9)} ${f(y + 10)} M ${f(cx + 9)} ${f(y + 10)} Q ${f(cx + half * .42)} ${f(y + 20)} ${f(cx + half - 42)} ${f(y + 1)}" fill="none" stroke="${p.sky}" stroke-width="4" stroke-linecap="round"/>`;
  return out;
}

function capSvg(g: LogoGenome, p: Palette, cx: number, cy: number,
  w: number, line: boolean): string {
  const h = w * .19, tilt = lerp(-10, 7, g.capAngle);
  const cross = lerp(6, 14, g.crossSize), tassel = lerp(28, 66, g.tassel);
  const fill = line ? "none" : p.navy;
  const stroke = line ? ` stroke="${p.navy}" stroke-width="${f(lerp(3.5, 6, g.stroke))}" stroke-linejoin="round"` : "";
  return `<g transform="rotate(${f(tilt)} ${f(cx)} ${f(cy)})">` +
    `<path d="M ${f(cx - w * .26)} ${f(cy + h * .4)} L ${f(cx + w * .26)} ${f(cy + h * .4)} L ${f(cx + w * .21)} ${f(cy + h * 2.1)} Q ${f(cx)} ${f(cy + h * 2.5)} ${f(cx - w * .21)} ${f(cy + h * 2.1)} Z" fill="${fill}"${stroke}/>` +
    `<path d="M ${f(cx)} ${f(cy - h)} L ${f(cx + w / 2)} ${f(cy)} L ${f(cx)} ${f(cy + h)} L ${f(cx - w / 2)} ${f(cy)} Z" fill="${fill}"${stroke}/>` +
    `<path d="M ${f(cx)} ${f(cy)} Q ${f(cx + w * .34)} ${f(cy + h * .2)} ${f(cx + w * .41)} ${f(cy + h * .55)} L ${f(cx + w * .41)} ${f(cy + h * .55 + tassel)}" fill="none" stroke="${GOLD}" stroke-width="${f(lerp(3.5, 7, g.goldShare))}" stroke-linecap="round"/>` +
    `<circle cx="${f(cx + w * .41)}" cy="${f(cy + h * .55 + tassel + 7)}" r="${f(5 + g.goldShare * 5)}" fill="${GOLD}"/>` +
    `<path d="M ${f(cx - cross * .32)} ${f(cy + h * 1.5 - cross)} h ${f(cross * .64)} v ${f(cross * .68)} h ${f(cross * .68)} v ${f(cross * .64)} h ${f(-cross * .68)} v ${f(cross * .68)} h ${f(-cross * .64)} v ${f(-cross * .68)} h ${f(-cross * .68)} v ${f(-cross * .64)} h ${f(cross * .68)} Z" fill="${line ? p.teal : "#ffffff"}"/>` +
    `</g>`;
}

function compassSvg(g: LogoGenome, p: Palette, cx: number, cy: number,
  r: number, line: boolean): string {
  const variant = category(g.compassVariant, 4);
  const strokeW = f(lerp(2.5, 5.5, g.stroke));
  if (variant === 1) { // four-point needle, split navy/gold
    return `<polygon points="${f(cx)},${f(cy - r)} ${f(cx + r * .18)},${f(cy)} ${f(cx)},${f(cy + r)} ${f(cx - r * .18)},${f(cy)}" fill="${p.navy}"/>` +
      `<polygon points="${f(cx - r)},${f(cy)} ${f(cx)},${f(cy - r * .18)} ${f(cx + r)},${f(cy)} ${f(cx)},${f(cy + r * .18)}" fill="${GOLD}"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .14)}" fill="#ffffff" stroke="${p.navy}" stroke-width="${strokeW}"/>`;
  }
  if (variant === 2) { // ring + needle
    return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${p.navy}" stroke-width="${strokeW}"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .78)}" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-dasharray="3 7"/>` +
      `<polygon points="${f(cx)},${f(cy - r * .82)} ${f(cx + r * .2)},${f(cy)} ${f(cx)},${f(cy + r * .82)} ${f(cx - r * .2)},${f(cy)}" fill="${p.teal}"/>` +
      `<polygon points="${f(cx - r * .82)},${f(cy)} ${f(cx)},${f(cy - r * .2)} ${f(cx + r * .82)},${f(cy)} ${f(cx)},${f(cy + r * .2)}" fill="${GOLD}" opacity=".9"/>`;
  }
  if (variant === 3) { // sun/guide rays
    let rays = "";
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, inner = r * .42, outer = r * (i % 2 ? .78 : 1);
      rays += `<path d="M ${f(cx + Math.cos(a) * inner)} ${f(cy + Math.sin(a) * inner)} L ${f(cx + Math.cos(a) * outer)} ${f(cy + Math.sin(a) * outer)}" stroke="${i % 2 ? p.teal : GOLD}" stroke-width="${strokeW}" stroke-linecap="round"/>`;
    }
    return rays + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .36)}" fill="${line ? "none" : p.navy}" stroke="${p.navy}" stroke-width="${strokeW}"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .13)}" fill="${GOLD}"/>`;
  }
  const pts: string[] = []; // classic 8-point compass star
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * .34;
    pts.push(`${f(cx + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${line ? "none" : GOLD}" stroke="${p.navy}" stroke-width="${strokeW}" stroke-linejoin="round"/>` +
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .15)}" fill="${p.navy}"/>`;
}

function ringSvg(g: LogoGenome, p: Palette, cx: number, cy: number, r: number): string {
  const style = category(g.ringStyle, 4);
  if (style === 0 && g.arcLaurel < .25) return "";
  if (style === 1) {
    let dots = "";
    const n = Math.round(lerp(10, 26, g.arcLaurel));
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (.85 + i / Math.max(1, n - 1) * 1.3);
      dots += `<circle cx="${f(cx + Math.cos(a) * r)}" cy="${f(cy + Math.sin(a) * r)}" r="${f(2 + g.arcLaurel * 2.6)}" fill="${GOLD}"/>`;
    }
    return dots + `<path d="M ${f(cx - r)} ${f(cy + r * .28)} A ${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(cy + r * .28)}" fill="none" stroke="${p.teal}" stroke-width="4" stroke-linecap="round" opacity=".65"/>`;
  }
  if (style === 2) return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${p.navy}" stroke-width="5"/>` +
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .92)}" fill="none" stroke="${GOLD}" stroke-width="2.5"/>`;
  return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${p.navy}" stroke-width="5" stroke-dasharray="${f(r * 2.6)} ${f(r * .55)}" stroke-linecap="round" transform="rotate(-38 ${f(cx)} ${f(cy)})"/>` +
    `<circle cx="${f(cx + r * .72)}" cy="${f(cy - r * .72)}" r="6" fill="${GOLD}"/>`;
}

function laurelSvg(g: LogoGenome, p: Palette, cx: number, cy: number,
  rx: number, ry: number): string {
  if (g.laurelDensity < .14) return "";
  const leaves = Math.round(lerp(4, 11, g.laurelDensity));
  let out = "";
  for (const side of [-1, 1]) {
    for (let i = 0; i < leaves; i++) {
      const t = i / Math.max(1, leaves - 1);
      const a = Math.PI * (.72 - t * .58);
      const x = cx + side * Math.cos(a) * rx;
      const y = cy + Math.sin(a) * ry;
      const rot = side * lerp(48, -28, t);
      out += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(lerp(13, 22, g.laurelDensity))}" ry="6.5" fill="${i % 2 ? p.teal : p.navy}" opacity=".88" transform="rotate(${f(rot)} ${f(x)} ${f(y)})"/>`;
    }
  }
  return out;
}

function pathSvg(g: LogoGenome, p: Palette, x0: number, y0: number,
  x1: number, y1: number, line: boolean): string {
  const style = category(g.pathStyle, 4);
  const steps = 3 + Math.round(g.pathSteps * 3);
  if (style === 3) { // dotted trail
    let out = "";
    for (let i = 0; i < steps + 4; i++) {
      const t = i / (steps + 3);
      const bend = Math.sin(t * Math.PI) * lerp(4, 34, g.pathCurve);
      out += `<circle cx="${f(lerp(x0, x1, t) + bend * .35)}" cy="${f(lerp(y0, y1, t))}" r="${f(lerp(4, 9, t))}" fill="${i % 2 ? p.sky : p.teal}"/>`;
    }
    return out;
  }
  if (style === 1 || style === 2) { // swoosh / arrow
    const bend = lerp(10, 72, g.pathCurve);
    const d = `M ${f(x0)} ${f(y0)} C ${f(x0 + bend)} ${f(y0 - 58)}, ${f(x1 - bend)} ${f(y1 + 58)}, ${f(x1)} ${f(y1)}`;
    let out = `<path d="${d}" fill="none" stroke="${p.teal}" stroke-width="${f(lerp(9, 24, g.pathWidth))}" stroke-linecap="round" opacity=".92"/>` +
      `<path d="${d}" fill="none" stroke="${p.sky}" stroke-width="${f(lerp(3, 8, g.pathWidth))}" stroke-linecap="round" opacity=".75"/>`;
    if (style === 2 || g.arrowRise > .45) {
      const s = lerp(18, 42, g.arrowRise);
      out += `<path d="M ${f(x1 - s)} ${f(y1 + 4)} L ${f(x1 + 8)} ${f(y1 - s)} L ${f(x1 + 10)} ${f(y1 + s * .55)}" fill="none" stroke="${p.teal}" stroke-width="${f(lerp(6, 13, g.pathWidth))}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return out;
  }
  let out = ""; // stepped blocks
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 1 : i / (steps - 1);
    const x = lerp(x0, x1, t) + Math.sin(t * Math.PI * .7) * lerp(0, 22, g.pathCurve);
    const y = lerp(y0, y1, t);
    const w = lerp(52, 92, t), thick = lerp(12, 25, g.pathWidth);
    out += line
      ? `<path d="M ${f(x - w / 2)} ${f(y)} H ${f(x + w / 2)}" stroke="${p.teal}" stroke-width="${f(lerp(4, 7, g.stroke))}" stroke-linecap="round"/>`
      : `<path d="M ${f(x - w / 2)} ${f(y)} L ${f(x + w / 2)} ${f(y - thick * .45)} L ${f(x + w / 2)} ${f(y + thick * .55)} L ${f(x - w / 2)} ${f(y + thick)} Z" fill="${i % 2 ? p.sky : p.teal}"/>`;
  }
  return out;
}

function stethoSvg(g: LogoGenome, p: Palette, cx: number, topY: number,
  spread: number, dropY: number, line: boolean): string {
  const style = category(g.stethoStyle, 4);
  const w = f(line ? lerp(3.5, 6, g.stroke) : lerp(6, 11, g.stroke));
  const chestR = lerp(13, 25, g.chestpiece);
  const ear = (x: number, y: number) =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Number(w) * 1.05)}" fill="${p.sky}"/>`;
  const chest = (x: number, y: number) =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(chestR)}" fill="${line ? "none" : p.navy}" stroke="${p.navy}" stroke-width="${w}"/>` +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(chestR * .55)}" fill="none" stroke="${GOLD}" stroke-width="${f(lerp(3, 6, g.goldShare))}"/>`;
  if (style === 1) { // diagonal tube following the journey
    return `<path d="M ${f(cx - spread)} ${f(topY)} C ${f(cx - spread * .72)} ${f(dropY - 18)}, ${f(cx + spread * .28)} ${f(dropY + 22)}, ${f(cx + spread * .82)} ${f(dropY)}" fill="none" stroke="${p.navy}" stroke-width="${w}" stroke-linecap="round"/>` +
      ear(cx - spread, topY) + ear(cx - spread * .78, topY - 16) +
      chest(cx + spread * .9, dropY + chestR * .55);
  }
  if (style === 2) { // compact badge U
    return `<path d="M ${f(cx - spread * .72)} ${f(topY)} C ${f(cx - spread * .78)} ${f(dropY)}, ${f(cx - spread * .25)} ${f(dropY + 34)}, ${f(cx + spread * .18)} ${f(dropY + 30)} C ${f(cx + spread * .62)} ${f(dropY + 26)}, ${f(cx + spread * .72)} ${f(dropY - 8)}, ${f(cx + spread * .72)} ${f(topY + 18)}" fill="none" stroke="${p.navy}" stroke-width="${w}" stroke-linecap="round"/>` +
      ear(cx - spread * .72, topY) + ear(cx + spread * .72, topY + 14) +
      chest(cx + spread * .72, dropY + chestR + 18);
  }
  // framing / minimal: two earpiece arms around the emblem
  return `<path d="M ${f(cx - spread)} ${f(topY)} C ${f(cx - spread - 8)} ${f(dropY - 54)}, ${f(cx - spread * .76)} ${f(dropY + 24)}, ${f(cx - spread * .4)} ${f(dropY + 42)}" fill="none" stroke="${p.navy}" stroke-width="${w}" stroke-linecap="round"/>` +
    `<path d="M ${f(cx + spread)} ${f(topY)} C ${f(cx + spread + 8)} ${f(dropY - 48)}, ${f(cx + spread * .96)} ${f(dropY + 8)}, ${f(cx + spread * .9)} ${f(dropY + 30)}" fill="none" stroke="${p.navy}" stroke-width="${w}" stroke-linecap="round"/>` +
    ear(cx - spread, topY - 4) + ear(cx + spread, topY - 4) +
    chest(cx + spread * .9, dropY + 30 + chestR);
}

function negativeCuts(g: LogoGenome): string {
  if (g.negativeSpace < .3) return "";
  const w = lerp(4, 18, g.negativeSpace);
  return `<path d="M 54 352 L 346 58" stroke="#ffffff" stroke-width="${f(w * .42)}" opacity="${f(.12 + g.negativeSpace * .2)}" stroke-linecap="round"/>` +
    `<circle cx="${f(lerp(92, 308, g.motifDominance))}" cy="196" r="${f(w)}" fill="#ffffff" opacity="${f(.1 + g.negativeSpace * .16)}"/>`;
}

/** Render one genome as standalone SVG (no text/shield/heartbeat genes). */
export function logoSvg(g0: LogoGenome, background = "#ffffff"): string {
  const g = normalizeLogoGenome(g0);
  const p = palette(g);
  const layout = category(g.layout, 5);
  const line = layout === 3 || g.lineStyle > .82;
  const bookHalf = lerp(104, 150, g.bookWidth);
  const capW = lerp(126, 196, g.capSize);
  const compR = lerp(28, 66, g.compassSize) * lerp(.78, 1.18, g.motifDominance);
  let body = "";
  if (layout === 0) { // central emblem: compass-led, cap crown, book base
    body = ringSvg(g, p, 200, 178, 132) + laurelSvg(g, p, 200, 214, 154, 122) +
      bookSvg(g, p, 200, 306, bookHalf, line) +
      pathSvg(g, p, 148, 282, 224, 196, line) +
      compassSvg(g, p, 200, 192, compR * 1.08, line) +
      stethoSvg(g, p, 200, 122, lerp(104, 132, g.stethoSpread), 232, line) +
      capSvg(g, p, 200, lerp(88, 62, g.capLift), capW * .7, line);
  } else if (layout === 1) { // diagonal journey
    body = compassSvg(g, p, 96, 104, compR * .72, line) +
      `<g transform="rotate(-4 142 318)">${bookSvg(g, p, 142, 318, bookHalf * .86, line)}</g>` +
      pathSvg(g, p, 128, 292, 258, 158, line) +
      stethoSvg(g, p, 214, 150, 104, 252, line) +
      capSvg(g, p, 282, lerp(112, 82, g.capLift), capW * .9, line) +
      ringSvg(g, p, 96, 104, compR * .98);
  } else if (layout === 2) { // circular badge (ring, not a shield)
    body = ringSvg({ ...g, ringStyle: Math.max(g.ringStyle, .55) }, p, 200, 198, 154) +
      laurelSvg(g, p, 200, 216, 132, 116) +
      bookSvg(g, p, 200, 302, bookHalf * .78, line) +
      pathSvg(g, p, 158, 282, 226, 208, line) +
      compassSvg(g, p, 200, 176, compR * .82, line) +
      stethoSvg(g, p, 200, 112, 88, 232, line) +
      capSvg(g, p, 200, 92, capW * .72, line);
  } else if (layout === 3) { // minimal line
    body = ringSvg(g, p, 200, 176, 126) +
      bookSvg(g, p, 200, 308, bookHalf * .92, true) +
      pathSvg(g, p, 150, 284, 238, 190, true) +
      compassSvg(g, p, 200, 176, compR * .9, true) +
      stethoSvg(g, p, 200, 104, 112, 238, true) +
      capSvg(g, p, 200, 88, capW * .8, true);
  } else { // flat geometric, negative-space cuts
    body = bookSvg(g, p, 188, 312, bookHalf * .94, false, true) +
      pathSvg(g, p, 116, 288, 252, 164, false) +
      compassSvg(g, p, 104, 128, compR * .94, false) +
      stethoSvg(g, p, 226, 142, 96, 248, false) +
      capSvg(g, p, 262, 104, capW * .94, false) + negativeCuts(g);
  }
  const scale = lerp(.9, 1.03, g.compositionScale);
  const bg = background === "none" ? "" :
    `<rect width="400" height="400" fill="${background}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="Evolved logo mark">${bg}<g transform="translate(200 200) scale(${f(scale)}) translate(-200 -200)">${body}</g></svg>`;
}

/* -------- quality-diversity search: islands, speciation, novelty ------ */
export interface LogoCandidate {
  rank: number; fitness: number; parts: LogoFitnessParts;
  objectives: LogoObjectives; genome: LogoGenome; svg: string;
  layout: LogoLayout; novelty: number; island: number;
}
export interface LogoDiversityMetrics {
  meanPairwiseDistance: number; minPairwiseDistance: number;
  meanNovelty: number; layoutCounts: Record<string, number>;
  layoutEntropy: number; meanDistanceToPrevious: number;
  minDistanceToPrevious: number;
}
export interface LogoEvolutionResult {
  seed: number; populationSize: number; generations: number;
  initialBest: number; bestFitness: number;
  history: Array<{ generation: number; best: number; average: number;
    diversity: number; novelty: number }>;
  candidates: LogoCandidate[]; diversity: LogoDiversityMetrics;
  archiveSize: number;
}

interface Scored {
  genome: LogoGenome; island: number; quality: number;
  objectives: LogoObjectives; novelty: number; shared: number;
  rank: number; crowding: number; human: number;
}

function noveltyOf(g: LogoGenome, pool: LogoGenome[], archive: LogoGenome[]): number {
  const distances = [...pool, ...archive.slice(-72), ...PREVIOUS_LOGO_GENOMES]
    .filter((o) => o !== g)
    .map((o) => logoGenomeDistance(g, o))
    .sort((a, b) => a - b);
  const k = Math.min(8, distances.length);
  if (!k) return 1;
  const meanKnn = distances.slice(0, k).reduce((s, v) => s + v, 0) / k;
  const prevPenalty = Math.max(0, .34 - Math.min(
    ...PREVIOUS_LOGO_GENOMES.map((o) => logoGenomeDistance(g, o)))) * .55;
  return clamp01(meanKnn / .52 - prevPenalty);
}

function paretoRank(pop: Scored[]): void {
  const keys: Array<keyof LogoObjectives> =
    ["simplicity", "pattern", "novelty", "readability"];
  const dominates = (a: Scored, b: Scored) =>
    keys.every((k) => a.objectives[k] >= b.objectives[k]) &&
    keys.some((k) => a.objectives[k] > b.objectives[k]);
  const remaining = new Set(pop);
  let rank = 0;
  while (remaining.size) {
    const front = [...remaining].filter((a) =>
      ![...remaining].some((b) => b !== a && dominates(b, a)));
    for (const ind of front) { ind.rank = rank; ind.crowding = 0; remaining.delete(ind); }
    for (const k of keys) {
      const sorted = [...front].sort((a, b) => a.objectives[k] - b.objectives[k]);
      if (sorted.length < 3) { sorted.forEach((i) => { i.crowding = 9; }); continue; }
      sorted[0].crowding = 9; sorted[sorted.length - 1].crowding = 9;
      const span = sorted[sorted.length - 1].objectives[k] - sorted[0].objectives[k] || 1;
      for (let i = 1; i < sorted.length - 1; i++) {
        sorted[i].crowding +=
          (sorted[i + 1].objectives[k] - sorted[i - 1].objectives[k]) / span;
      }
    }
    rank++;
  }
}

function scorePopulation(pop: Scored[], archive: LogoGenome[]): void {
  const n = pop.length;
  const matrix = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = logoGenomeDistance(pop[i].genome, pop[j].genome);
      matrix[i * n + j] = d; matrix[j * n + i] = d;
    }
  }
  const archivePool = [...archive.slice(-72), ...PREVIOUS_LOGO_GENOMES];
  for (let i = 0; i < n; i++) {
    const ind = pop[i];
    ind.quality = logoFitness(ind.genome);
    const distances: number[] = [];
    let niche = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const d = matrix[i * n + j];
      distances.push(d);
      if (d < .42) niche += 1 - d / .42;
    }
    let prevMin = Infinity;
    for (const other of archivePool) {
      const d = logoGenomeDistance(ind.genome, other);
      distances.push(d);
    }
    for (const other of PREVIOUS_LOGO_GENOMES) {
      prevMin = Math.min(prevMin, logoGenomeDistance(ind.genome, other));
    }
    distances.sort((a, b) => a - b);
    const k = Math.min(8, distances.length);
    const meanKnn = distances.slice(0, k).reduce((sum, v) => sum + v, 0) / k;
    ind.novelty = clamp01(meanKnn / .52 -
      Math.max(0, .34 - prevMin) * .55);
    ind.objectives = logoObjectives(ind.genome, ind.novelty);
    ind.shared = (ind.quality + .34 * ind.novelty + ind.human * .45) /
      Math.pow(Math.max(1, niche), .62);
  }
  paretoRank(pop);
}

function tournament(pop: Scored[], rng: Rng): Scored {
  let best = pop[rng.int(0, pop.length)];
  for (let i = 0; i < 3; i++) {
    const c = pop[rng.int(0, pop.length)];
    if (c.rank < best.rank ||
      (c.rank === best.rank && c.crowding * .35 + c.shared + c.quality * .8 > best.crowding * .35 + best.shared + best.quality * .8)) {
      best = c;
    }
  }
  return best;
}

export function logoDiversityMetrics(
  genomes: LogoGenome[], novelty = 0,
): LogoDiversityMetrics {
  const distances: number[] = [];
  for (let i = 0; i < genomes.length; i++) {
    for (let j = i + 1; j < genomes.length; j++) {
      distances.push(logoGenomeDistance(genomes[i], genomes[j]));
    }
  }
  const layoutCounts: Record<string, number> = {};
  for (const g of genomes) layoutCounts[layoutOf(g)] =
    (layoutCounts[layoutOf(g)] ?? 0) + 1;
  const entropy = Object.values(layoutCounts).reduce((s, n) => {
    const p = n / Math.max(1, genomes.length);
    return s - p * Math.log2(p);
  }, 0) / Math.log2(5);
  const prev = genomes.map((g) => Math.min(
    ...PREVIOUS_LOGO_GENOMES.map((o) => logoGenomeDistance(g, o))));
  return {
    meanPairwiseDistance: distances.length
      ? distances.reduce((s, v) => s + v, 0) / distances.length : 0,
    minPairwiseDistance: distances.length ? Math.min(...distances) : 0,
    meanNovelty: novelty,
    layoutCounts,
    layoutEntropy: entropy,
    meanDistanceToPrevious: prev.length
      ? prev.reduce((s, v) => s + v, 0) / prev.length : 0,
    minDistanceToPrevious: prev.length ? Math.min(...prev) : 0,
  };
}

function selectDistinct(pool: Scored[], limit: number): LogoCandidate[] {
  const chosen: Scored[] = [];
  const sorted = [...pool].sort((a, b) =>
    (b.quality + .3 * b.novelty) - (a.quality + .3 * a.novelty));
  // Guarantee family coverage first, then greedy maximin diversity.
  for (let round = 0; round < 2; round++) {
    for (let island = 0; island < 5 && chosen.length < limit; island++) {
      const local = sorted.filter((i) => i.island === island &&
        !chosen.includes(i));
      if (!local.length) continue;
      // Second representative of a family must be its most distinct member,
      // not merely the runner-up clone of the family champion.
      const pick = round === 0 ? local[0] : local.reduce((best, ind) => {
        const score = (x: Scored) => .45 * x.quality + .55 * Math.min(
          ...chosen.map((c) => logoGenomeDistance(x.genome, c.genome)));
        return score(ind) > score(best) ? ind : best;
      }, local[0]);
      chosen.push(pick);
    }
  }
  while (chosen.length < limit) {
    let best: Scored | undefined, bestScore = -Infinity;
    for (const ind of sorted) {
      if (chosen.includes(ind)) continue;
      const sameLayout = chosen.filter((c) => c.island === ind.island).length;
      if (sameLayout >= 3 && sorted.some((o) => !chosen.includes(o) &&
        chosen.filter((c) => c.island === o.island).length < 3)) continue;
      const minDist = Math.min(...chosen.map((c) =>
        logoGenomeDistance(ind.genome, c.genome)));
      const score = .48 * ind.quality + .22 * ind.novelty + .52 * minDist +
        .18 * ind.human;
      if (score > bestScore) { bestScore = score; best = ind; }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen
    .sort((a, b) => (b.quality + .3 * b.novelty + .2 * b.human) -
      (a.quality + .3 * a.novelty + .2 * a.human))
    .map((ind, i) => ({
      rank: i + 1,
      fitness: ind.quality,
      parts: { ...logoFitnessParts(ind.genome), novelty: ind.novelty },
      objectives: ind.objectives,
      genome: { ...ind.genome },
      svg: logoSvg(ind.genome),
      layout: layoutOf(ind.genome),
      novelty: ind.novelty,
      island: ind.island,
    }));
}

/**
 * Interactive quality-diversity session. Five islands evolve in parallel;
 * mating is speciated by layout family, migration is rare and re-speciates
 * the migrant, and human favourites receive a breeding boost.
 */
export class LogoEvolutionSession {
  generation = 0;
  population: LogoGenome[] = [];
  archive: LogoGenome[] = [...PREVIOUS_LOGO_GENOMES];
  history: LogoEvolutionResult["history"] = [];
  initialBest = 0;
  private scored: Scored[] = [];
  private rng: Rng;
  private humanBoost = new Map<string, number>();

  constructor(public seed = 42, public populationSize = 180) {
    this.rng = new Rng(seed);
    const perIsland = Math.max(8, Math.floor(populationSize / 5));
    for (let island = 0; island < 5; island++) {
      for (let i = 0; i < perIsland; i++) {
        this.population.push(randomLogo(this.rng, island));
      }
    }
    this.rescore();
    this.initialBest = Math.max(...this.scored.map((i) => i.quality));
    this.record();
  }

  private key(g: LogoGenome): string {
    return LOGO_GENES.map((k) => g[k].toFixed(3)).join(",");
  }
  private rescore(): void {
    this.scored = this.population.map((genome) => ({
      genome,
      island: category(genome.layout, 5),
      quality: 0, novelty: 0, shared: 0, rank: 0, crowding: 0,
      objectives: logoObjectives(genome),
      human: this.humanBoost.get(this.key(genome)) ?? 0,
    }));
    scorePopulation(this.scored, this.archive);
  }
  private record(): void {
    const best = Math.max(...this.scored.map((i) => i.quality));
    const average = this.scored.reduce((s, i) => s + i.quality, 0) /
      this.scored.length;
    const novelty = this.scored.reduce((s, i) => s + i.novelty, 0) /
      this.scored.length;
    const sample = this.scored.filter((_, i) => i % 6 === 0)
      .map((i) => i.genome);
    this.history.push({
      generation: this.generation, best, average, novelty,
      diversity: logoDiversityMetrics(sample).meanPairwiseDistance,
    });
  }
  get best(): LogoCandidate { return this.candidates(1)[0]; }
  candidates(limit = 12): LogoCandidate[] {
    const archiveScored: Scored[] = this.archive.slice(-80).map((genome) => ({
      genome, island: category(genome.layout, 5), quality: logoFitness(genome),
      novelty: noveltyOf(genome, this.population, this.archive),
      shared: 0, rank: 0, crowding: 0,
      objectives: logoObjectives(genome, .7),
      human: this.humanBoost.get(this.key(genome)) ?? 0,
    }));
    return selectDistinct([...this.scored, ...archiveScored], limit);
  }
  diversity(limit = 12): LogoDiversityMetrics {
    const c = this.candidates(limit);
    return logoDiversityMetrics(c.map((x) => x.genome),
      c.reduce((s, x) => s + x.novelty, 0) / Math.max(1, c.length));
  }

  step(generations = 1): void {
    for (let gen = 0; gen < generations; gen++) {
      const next: LogoGenome[] = [];
      for (let island = 0; island < 5; island++) {
        const pop = this.scored.filter((i) => i.island === island);
        if (!pop.length) continue;
        const elites = [...pop].sort((a, b) =>
          (b.quality + .25 * b.novelty + .2 * b.human) -
          (a.quality + .25 * a.novelty + .2 * a.human)).slice(0, 4);
        next.push(...elites.map((i) => ({ ...i.genome })));
        const diversity = logoDiversityMetrics(pop.map((i) => i.genome))
          .meanPairwiseDistance;
        const sigma = diversity < .18 ? .16 : diversity < .3 ? .11 : .075;
        while (next.filter((g) => category(g.layout, 5) === island).length < pop.length) {
          const a = tournament(pop, this.rng);
          const b = tournament(pop, this.rng);
          let child = this.rng.next() < .86
            ? crossoverLogo(a.genome, b.genome, this.rng) : { ...a.genome };
          child = mutateLogo(child, .2, this.rng, sigma);
          child.layout = layoutGene(island); // speciation barrier
          next.push(child);
        }
      }
      this.population = next;
      this.generation++;
      // Rare ring migration: a novel migrant adopts the host species layout.
      if (this.generation % 18 === 0) {
        for (let island = 0; island < 5; island++) {
          const source = this.population.filter(
            (g) => category(g.layout, 5) === (island + 4) % 5);
          const migrant = { ...source[this.rng.int(0, source.length)] };
          migrant.layout = layoutGene(island);
          const hostIdx = this.population.findIndex(
            (g) => category(g.layout, 5) === island);
          if (hostIdx >= 0) this.population[hostIdx] =
            mutateLogo(migrant, .3, this.rng, .13);
          this.population[hostIdx].layout = layoutGene(island);
        }
      }
      this.rescore();
      // Novelty archive: keep behaviourally new marks, cap its size.
      const novel = [...this.scored].sort((a, b) => b.novelty - a.novelty)
        .slice(0, 5);
      for (const ind of novel) {
        if (this.archive.every((o) =>
          logoGenomeDistance(ind.genome, o) > .27)) {
          this.archive.push({ ...ind.genome });
        }
      }
      if (this.archive.length > 260) {
        this.archive = [...PREVIOUS_LOGO_GENOMES,
          ...this.archive.slice(-254)];
      }
      this.record();
    }
  }

  /** Human-in-the-loop: favourites breed the next population. */
  breedFavorites(favoriteGenomes: LogoGenome[], generations = 12): void {
    if (!favoriteGenomes.length) return;
    for (const g of favoriteGenomes) {
      this.humanBoost.set(this.key(g),
        (this.humanBoost.get(this.key(g)) ?? 0) + 1);
      if (this.archive.every((o) => logoGenomeDistance(g, o) > .12)) {
        this.archive.push({ ...g });
      }
    }
    const perIsland = Math.max(8, Math.floor(this.populationSize / 5));
    const next: LogoGenome[] = [];
    for (let island = 0; island < 5; island++) {
      const local = favoriteGenomes.filter(
        (g) => category(g.layout, 5) === island);
      const parents = local.length ? local : favoriteGenomes;
      for (let i = 0; i < perIsland; i++) {
        const a = parents[this.rng.int(0, parents.length)];
        const b = parents[this.rng.int(0, parents.length)];
        let child = crossoverLogo(a, b, this.rng);
        child = mutateLogo(child, .22, this.rng, .1);
        child.layout = layoutGene(island);
        next.push(child);
      }
      // Preserve each favourite verbatim in its own species.
      for (const g of local) {
        const idx = next.findIndex((x) => category(x.layout, 5) === island);
        if (idx >= 0) next[idx] = { ...g };
      }
    }
    this.population = next;
    this.rescore();
    this.step(generations);
  }
}

/** Breed a fresh population from human-selected favourites. */
export function breedLogoGeneration(
  favoriteGenomes: LogoGenome[], seed = 42, populationSize = 180,
  generations = 12,
): LogoEvolutionResult {
  const session = new LogoEvolutionSession(seed, populationSize);
  session.breedFavorites(favoriteGenomes, generations);
  return sessionResult(session);
}

function sessionResult(session: LogoEvolutionSession): LogoEvolutionResult {
  const candidates = session.candidates(12);
  return {
    seed: session.seed,
    populationSize: session.populationSize,
    generations: session.generation,
    initialBest: session.initialBest,
    bestFitness: Math.max(...candidates.map((c) => c.fitness)),
    history: session.history,
    candidates,
    diversity: session.diversity(12),
    archiveSize: session.archive.length,
  };
}

/** Seeded multi-island run returning 12 distinct candidates. */
export function evolveLogos(
  seed = 42, generations = 180, populationSize = 180,
): LogoEvolutionResult {
  const session = new LogoEvolutionSession(seed, populationSize);
  session.step(generations);
  return sessionResult(session);
}

/** Run several seeded island populations and merge their shortlists. */
export function evolveLogoSeeds(
  seeds: number[] = [42, 7, 2026], generations = 180, populationSize = 180,
): LogoEvolutionResult {
  const sessions = seeds.map((seed) => {
    const session = new LogoEvolutionSession(seed, populationSize);
    session.step(generations);
    return session;
  });
  const pool: Scored[] = sessions.flatMap((session) =>
    session.candidates(12).map((c) => ({
      genome: c.genome, island: c.island, quality: c.fitness,
      novelty: c.novelty, shared: 0, rank: 0, crowding: 0,
      objectives: c.objectives, human: 0,
    })));
  const candidates = selectDistinct(pool, 12);
  const diversity = logoDiversityMetrics(candidates.map((c) => c.genome),
    candidates.reduce((sum, c) => sum + c.novelty, 0) / candidates.length);
  return {
    seed: seeds[0] ?? 42,
    populationSize: populationSize * seeds.length,
    generations,
    initialBest: Math.max(...sessions.map((s) => s.initialBest)),
    bestFitness: Math.max(...candidates.map((c) => c.fitness)),
    history: sessions[0]?.history ?? [],
    candidates,
    diversity,
    archiveSize: sessions.reduce((sum, s) => sum + s.archive.length, 0),
  };
}
