import { GeneticAlgorithm, defaultConfig, type Problem } from "./ga.js";
import type { Rng } from "./rng.js";

/**
 * Logo Evolution — a parametric brand-mark genome for Erfan Hashmpur.
 *
 * Every individual is a complete logo: an open book (study / Konkur), an
 * ascending stepped path (the personal journey), a graduation cap (the
 * university / medicine goal) and a stethoscope (medicine), drawn only in
 * navy + teal + sky + a gold accent. There is deliberately no gene for
 * text, a shield or a heartbeat line: those brand constraints hold by
 * construction, and the fitness function rewards simplicity, small-size
 * readability, balance and clear spacing between the four symbols.
 */
export interface LogoGenome {
  bookWidth: number;      // half-width of the open book
  bookCurve: number;      // page sweep depth
  bookLayers: number;     // visible page layers (discrete-ish)
  pathSteps: number;      // number of ascending steps (discrete-ish)
  pathCurve: number;      // how strongly the path bends
  pathWidth: number;      // step thickness
  capSize: number;        // graduation-cap board size
  capAngle: number;       // cap tilt
  capLift: number;        // cap height above the path
  tassel: number;         // tassel length
  stethoSpread: number;   // stethoscope earpiece spread
  stethoDrop: number;     // how far the tube drops beside the cap
  chestpiece: number;     // stethoscope chestpiece radius
  crossSize: number;      // small medical cross on the cap
  symmetry: number;       // left/right composition balance pull
  spacing: number;        // breathing room between symbols
  stroke: number;         // outline / tube stroke weight
  goldShare: number;      // gold accent share (tassel + summit dot)
  tealShare: number;      // teal vs sky balance in path/book
  navyDepth: number;      // navy darkness
  // Pattern genes distilled from the user's 13-logo reference collection
  // (style features only — no reference logo is copied):
  compassSize: number;    // compass-star guide emblem above the book
  arcLaurel: number;      // dotted arc / laurel framing strength
  centerStack: number;    // centred vertical emblem-over-book stacking
  arrowRise: number;      // rising arrow tip on the path summit
  lineStyle: number;      // thin-line emblem vs bold flat fill balance
}

export const LOGO_GENES = [
  "bookWidth", "bookCurve", "bookLayers", "pathSteps", "pathCurve", "pathWidth",
  "capSize", "capAngle", "capLift", "tassel", "stethoSpread", "stethoDrop",
  "chestpiece", "crossSize", "symmetry", "spacing", "stroke", "goldShare",
  "tealShare", "navyDepth",
  "compassSize", "arcLaurel", "centerStack", "arrowRise", "lineStyle",
] as const satisfies readonly (keyof LogoGenome)[];

/** Design-prior targets: where a calm, readable mark wants each gene. */
const TARGET: LogoGenome = {
  bookWidth: 0.8, bookCurve: 0.5, bookLayers: 0.34, pathSteps: 0.46,
  pathCurve: 0.5, pathWidth: 0.5, capSize: 0.62, capAngle: 0.5,
  capLift: 0.58, tassel: 0.46, stethoSpread: 0.58, stethoDrop: 0.52,
  chestpiece: 0.46, crossSize: 0.4, symmetry: 0.86, spacing: 0.68,
  stroke: 0.44, goldShare: 0.46, tealShare: 0.36, navyDepth: 0.76,
  compassSize: 0.62, arcLaurel: 0.52, centerStack: 0.84,
  arrowRise: 0.54, lineStyle: 0.58,
};

/** Exported pattern priors from the reference collection (for docs/tests). */
export const LOGO_PATTERN_PRIORS: Readonly<LogoGenome> = TARGET;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const near = (v: number, target: number, width = 0.34) =>
  Math.max(0, 1 - Math.abs(v - target) / width);

export interface LogoFitnessParts {
  total: number; simplicity: number; readability: number;
  balance: number; brand: number; harmony: number; pattern: number;
}

/**
 * Fitness in [0, 1]. Brand constraints (cap + book + path + stethoscope,
 * navy family, no text/shield/heartbeat) are structural; the score grades
 * how calmly the four symbols share one small square.
 */
export function logoFitnessParts(g: LogoGenome): LogoFitnessParts {
  // Simplicity: fewer steps/layers, moderate stroke, restrained gold.
  const simplicity =
    0.3 * near(g.pathSteps, 0.5, 0.42) +
    0.25 * near(g.bookLayers, 0.35, 0.46) +
    0.25 * near(g.stroke, 0.52, 0.5) +
    0.2 * near(g.goldShare, 0.3, 0.42);
  // Small-size readability: bold cap/book, clear spacing, visible cross
  // and chestpiece, nothing hair-thin.
  const readability =
    0.24 * near(g.capSize, 0.68, 0.42) +
    0.2 * near(g.bookWidth, 0.74, 0.42) +
    0.2 * near(g.spacing, 0.62, 0.42) +
    0.18 * near(g.chestpiece, 0.52, 0.42) +
    0.18 * near(g.crossSize, 0.45, 0.46);
  // Balance: symmetry pull, cap lift vs book mass, path bend.
  const balance =
    0.34 * near(g.symmetry, 0.64, 0.42) +
    0.33 * near(g.capLift, 0.55, 0.42) +
    0.33 * near(g.pathCurve, 0.58, 0.46);
  // Brand: all four symbols clearly present and in proportion.
  const brand =
    0.25 * near(g.capAngle, 0.46, 0.46) +
    0.25 * near(g.stethoSpread, 0.64, 0.42) +
    0.25 * near(g.stethoDrop, 0.56, 0.42) +
    0.25 * near(g.tassel, 0.5, 0.46);
  // Colour harmony inside the navy family.
  const harmony =
    0.4 * near(g.navyDepth, 0.7, 0.42) +
    0.35 * near(g.tealShare, 0.58, 0.46) +
    0.25 * near(g.bookCurve, 0.55, 0.46);
  // Interaction penalties: cap crowding the stethoscope, path eating the
  // book, or a huge cap on a tiny book all read badly at avatar size.
  const crowding = Math.max(0, g.capSize + g.stethoSpread - 1.45) * 0.35;
  const pathEatsBook = Math.max(0, g.pathWidth + g.bookLayers - 1.35) * 0.25;
  const topHeavy = Math.max(0, g.capSize - g.bookWidth - 0.18) * 0.3;
  // Reference-collection pattern match: centred emblem over a wide open
  // book, compass-star guide, dotted-arc/laurel framing, rising arrow,
  // navy+gold dominance with restrained teal, thin-line/flat balance.
  const pattern =
    0.2 * near(g.compassSize, 0.62, 0.42) +
    0.16 * near(g.centerStack, 0.84, 0.4) +
    0.14 * near(g.symmetry, 0.86, 0.4) +
    0.12 * near(g.arcLaurel, 0.52, 0.46) +
    0.12 * near(g.arrowRise, 0.54, 0.46) +
    0.1 * near(g.lineStyle, 0.58, 0.46) +
    0.08 * near(g.goldShare, 0.46, 0.42) +
    0.08 * near(g.tealShare, 0.36, 0.42);
  const prior = LOGO_GENES.reduce(
    (sum, k) => sum + near(g[k], TARGET[k], 0.48), 0) / LOGO_GENES.length;
  const total = clamp01(
    0.18 * simplicity + 0.22 * readability + 0.15 * balance +
    0.15 * brand + 0.08 * harmony + 0.18 * pattern + 0.04 * prior -
    crowding - pathEatsBook - topHeavy,
  );
  return { total, simplicity, readability, balance, brand, harmony, pattern };
}

export const logoFitness = (g: LogoGenome): number => logoFitnessParts(g).total;

export const logoProblem: Problem<LogoGenome> = {
  randomGenome: (rng) => Object.fromEntries(
    LOGO_GENES.map((k) => [k, clamp01(TARGET[k] + rng.gaussian() * 0.24)]),
  ) as unknown as LogoGenome,
  fitness: logoFitness,
  crossover: (a, b, rng) => Object.fromEntries(LOGO_GENES.map((k) => [
    k, clamp01(rng.next() < 0.5 ? (a[k] + b[k]) / 2 : (rng.next() < 0.5 ? a[k] : b[k])),
  ])) as unknown as LogoGenome,
  mutate: (g, rate, rng) => Object.fromEntries(LOGO_GENES.map((k) => [
    k, clamp01(g[k] + (rng.next() < rate ? rng.gaussian() * 0.09 : 0)),
  ])) as unknown as LogoGenome,
  clone: (g) => ({ ...g }),
};

/* ---------------- SVG rendering ---------------- */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const f = (n: number) => Math.round(n * 10) / 10;

function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(lerp(v, pb[i], t))
    .toString(16).padStart(2, "0")).join("");
}
const navy = (depth: number) => mixHex("#16406e", "#071f42", depth);
const teal = (share: number) => mixHex("#0e7c86", "#0a9488", share);
const sky = (share: number) => mixHex("#2f9be8", "#22b8cf", share);
const GOLD = "#d9a441";

/**
 * Render one genome as a standalone SVG logo (no text, no shield, no
 * heartbeat). `background` may be "none" for a transparent export.
 */
export function logoSvg(g: LogoGenome, background = "#ffffff"): string {
  const cx = 200 + (g.symmetry - 0.5) * 22;
  const bookHalf = lerp(104, 148, g.bookWidth);
  const bookY = 304;
  const curve = lerp(30, 64, g.bookCurve);
  const layers = 1 + Math.round(g.bookLayers * 2); // 1..3 page layers
  const steps = 3 + Math.round(g.pathSteps * 2);    // 3..5 steps
  const stepThick = lerp(14, 26, g.pathWidth);
  const capW = lerp(132, 190, g.capSize);
  const capCx = cx + lerp(38, 4, g.centerStack) + (g.symmetry - 0.5) * 8;
  const capCy = lerp(126, 92, g.capLift);
  const capTilt = lerp(-9, 6, g.capAngle);
  const gap = lerp(5, 16, g.spacing);
  const strokeW = lerp(6, 11, g.stroke);
  const navyC = navy(g.navyDepth), tealC = teal(g.tealShare), skyC = sky(g.tealShare);
  const goldW = lerp(3.5, 7, g.goldShare);

  // Ascending stepped path from the book's heart to beneath the cap.
  const pathPts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 1 : i / (steps - 1);
    const bend = Math.sin(t * Math.PI * 0.7) * lerp(4, 30, g.pathCurve);
    pathPts.push([
      lerp(cx - 72, capCx - 34, t) + bend * 0.3,
      lerp(bookY - 46, capCy + capW * 0.24 + gap, t),
    ]);
  }
  const ribbon = `<path d="M ${f(cx - 76)} ${f(bookY - 18)} C ${f(cx - 30)} ${f(bookY - 74)}, ${f(capCx - 62)} ${f(capCy + 92)}, ${f(capCx - 6)} ${f(capCy + capW * 0.3)}" fill="none" stroke="${skyC}" stroke-width="${f(stepThick * 0.72)}" stroke-linecap="round" opacity="0.5"/>`;
  const stepEls = pathPts.map(([x, y], i) => {
    const w = lerp(62, 96, i / Math.max(1, steps - 1));
    const col = i % 2 === 0 ? tealC : skyC;
    return `<path d="M ${f(x - w / 2)} ${f(y)} L ${f(x + w / 2)} ${f(y - stepThick * 0.5)} L ${f(x + w / 2)} ${f(y + stepThick * 0.5)} L ${f(x - w / 2)} ${f(y + stepThick)} Z" fill="${col}"/>`;
  }).join("");

  // Open book: coloured covers under white page sweeps, centre spine.
  const bookEls: string[] = [];
  for (let l = layers - 1; l >= 0; l--) {
    const inset = l * 12, lift = l * 9;
    const col = l === 0 ? navyC : l === 1 ? tealC : skyC;
    bookEls.push(
      `<path d="M ${f(cx - bookHalf + inset)} ${f(bookY - 30 - lift)} ` +
      `Q ${f(cx - bookHalf * 0.48)} ${f(bookY + curve * 0.28 - lift)} ${f(cx)} ${f(bookY - 12 - lift)} ` +
      `Q ${f(cx + bookHalf * 0.48)} ${f(bookY + curve * 0.28 - lift)} ${f(cx + bookHalf - inset)} ${f(bookY - 30 - lift)} ` +
      `L ${f(cx + bookHalf - inset - 10)} ${f(bookY + 18 - lift)} ` +
      `Q ${f(cx + bookHalf * 0.44)} ${f(bookY + curve - lift)} ${f(cx)} ${f(bookY + 34 - lift)} ` +
      `Q ${f(cx - bookHalf * 0.44)} ${f(bookY + curve - lift)} ${f(cx - bookHalf + inset + 10)} ${f(bookY + 18 - lift)} Z" fill="${col}"/>`,
    );
  }
  bookEls.push(
    `<path d="M ${f(cx - bookHalf + 18)} ${f(bookY - 22)} Q ${f(cx - bookHalf * 0.46)} ${f(bookY + 12)} ${f(cx)} ${f(bookY - 4)} Q ${f(cx + bookHalf * 0.46)} ${f(bookY + 12)} ${f(cx + bookHalf - 18)} ${f(bookY - 22)} L ${f(cx + bookHalf - 28)} ${f(bookY + 10)} Q ${f(cx + bookHalf * 0.42)} ${f(bookY + curve * 0.82)} ${f(cx)} ${f(bookY + 24)} Q ${f(cx - bookHalf * 0.42)} ${f(bookY + curve * 0.82)} ${f(cx - bookHalf + 28)} ${f(bookY + 10)} Z" fill="#ffffff"/>` +
    `<path d="M ${f(cx - bookHalf + 38)} ${f(bookY + 2)} Q ${f(cx - bookHalf * 0.42)} ${f(bookY + 24)} ${f(cx - 8)} ${f(bookY + 12)} M ${f(cx + 8)} ${f(bookY + 12)} Q ${f(cx + bookHalf * 0.42)} ${f(bookY + 24)} ${f(cx + bookHalf - 38)} ${f(bookY + 2)}" fill="none" stroke="${skyC}" stroke-width="4" stroke-linecap="round"/>`,
  );

  // Stethoscope framing the cap; tube drops to the chestpiece.
  const spread = lerp(86, 122, g.stethoSpread);
  const earY = capCy - capW * 0.08;
  const dropY = lerp(214, 264, g.stethoDrop);
  const chestR = lerp(14, 25, g.chestpiece);
  const chestX = cx + spread * 0.94, chestY = dropY + chestR;
  const stetho =
    `<path d="M ${f(cx - spread)} ${f(earY + 14)} C ${f(cx - spread - 10)} ${f(dropY - 58)}, ${f(cx - spread * 0.78)} ${f(dropY + 28)}, ${f(cx - spread * 0.42)} ${f(dropY + 48)}" fill="none" stroke="${navyC}" stroke-width="${f(strokeW)}" stroke-linecap="round"/>` +
    `<path d="M ${f(cx + spread)} ${f(earY + 14)} C ${f(cx + spread + 10)} ${f(dropY - 52)}, ${f(chestX + 14)} ${f(chestY - chestR - 30)}, ${f(chestX)} ${f(chestY - chestR)}" fill="none" stroke="${navyC}" stroke-width="${f(strokeW)}" stroke-linecap="round"/>` +
    `<circle cx="${f(cx - spread)}" cy="${f(earY + 10)}" r="${f(strokeW * 1.02)}" fill="${skyC}"/>` +
    `<circle cx="${f(cx + spread)}" cy="${f(earY + 10)}" r="${f(strokeW * 1.02)}" fill="${skyC}"/>` +
    `<circle cx="${f(chestX)}" cy="${f(chestY)}" r="${f(chestR)}" fill="${navyC}"/>` +
    `<circle cx="${f(chestX)}" cy="${f(chestY)}" r="${f(chestR * 0.56)}" fill="none" stroke="${GOLD}" stroke-width="${f(goldW * 0.85)}"/>`;

  // Graduation cap: flat board, shallow crown, gold tassel, white cross.
  const boardH = capW * 0.19;
  const cross = lerp(7, 15, g.crossSize);
  const tasselLen = lerp(32, 70, g.tassel);
  const cap =
    `<g transform="rotate(${f(capTilt)} ${f(capCx)} ${f(capCy)})">` +
    `<path d="M ${f(capCx - capW * 0.26)} ${f(capCy + boardH * 0.42)} L ${f(capCx + capW * 0.26)} ${f(capCy + boardH * 0.42)} L ${f(capCx + capW * 0.21)} ${f(capCy + boardH * 2.15)} Q ${f(capCx)} ${f(capCy + boardH * 2.55)} ${f(capCx - capW * 0.21)} ${f(capCy + boardH * 2.15)} Z" fill="${navyC}"/>` +
    `<path d="M ${f(capCx)} ${f(capCy - boardH)} L ${f(capCx + capW / 2)} ${f(capCy)} L ${f(capCx)} ${f(capCy + boardH)} L ${f(capCx - capW / 2)} ${f(capCy)} Z" fill="${navyC}"/>` +
    `<path d="M ${f(capCx)} ${f(capCy - boardH * 0.1)} Q ${f(capCx + capW * 0.33)} ${f(capCy + boardH * 0.12)} ${f(capCx + capW * 0.41)} ${f(capCy + boardH * 0.55)}" fill="none" stroke="${GOLD}" stroke-width="${f(goldW)}" stroke-linecap="round"/>` +
    `<path d="M ${f(capCx + capW * 0.41)} ${f(capCy + boardH * 0.55)} L ${f(capCx + capW * 0.41)} ${f(capCy + boardH * 0.55 + tasselLen)}" stroke="${GOLD}" stroke-width="${f(goldW)}" stroke-linecap="round"/>` +
    `<circle cx="${f(capCx + capW * 0.41)}" cy="${f(capCy + boardH * 0.55 + tasselLen + 7)}" r="${f(6 + g.goldShare * 5)}" fill="${GOLD}"/>` +
    `<path d="M ${f(capCx - cross * 0.32)} ${f(capCy + boardH * 1.55 - cross)} h ${f(cross * 0.64)} v ${f(cross * 0.68)} h ${f(cross * 0.68)} v ${f(cross * 0.64)} h ${f(-cross * 0.68)} v ${f(cross * 0.68)} h ${f(-cross * 0.64)} v ${f(-cross * 0.68)} h ${f(-cross * 0.68)} v ${f(-cross * 0.64)} h ${f(cross * 0.68)} Z" fill="#ffffff"/>` +
    `</g>`;

  // Compass-star guide emblem (collection's dominant motif): 8-point star
  // centred above the book, behind the cap, gold/navy, dotted arc around.
  const compR = lerp(26, 58, g.compassSize);
  const compCx = cx, compCy = capCy - compR * 0.72;
  const starPts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? compR : compR * 0.34;
    starPts.push(`${f(compCx + Math.cos(ang) * r)},${f(compCy + Math.sin(ang) * r)}`);
  }
  const arcR = compR * 1.28;
  const dots: string[] = [];
  const dotCount = Math.round(lerp(0, 14, g.arcLaurel));
  for (let i = 0; i < dotCount; i++) {
    const ang = Math.PI * (0.95 + (i / Math.max(1, dotCount - 1)) * 1.1);
    dots.push(`<circle cx="${f(compCx + Math.cos(ang) * arcR)}" cy="${f(compCy + Math.sin(ang) * arcR)}" r="${f(2 + g.arcLaurel * 2.4)}" fill="${GOLD}" opacity="0.85"/>`);
  }
  const laurel = g.arcLaurel > 0.35
    ? `<path d="M ${f(cx - bookHalf - 8)} ${f(bookY + 6)} Q ${f(cx - bookHalf - 26)} ${f(bookY - 92)} ${f(cx - bookHalf + 22)} ${f(bookY - 148)}" fill="none" stroke="${navyC}" stroke-width="${f(3 + g.arcLaurel * 4)}" stroke-linecap="round" opacity="0.55"/>` +
      `<path d="M ${f(cx + bookHalf + 8)} ${f(bookY + 6)} Q ${f(cx + bookHalf + 26)} ${f(bookY - 92)} ${f(cx + bookHalf - 22)} ${f(bookY - 148)}" fill="none" stroke="${navyC}" stroke-width="${f(3 + g.arcLaurel * 4)}" stroke-linecap="round" opacity="0.55"/>`
    : "";
  const compass =
    dots.join("") +
    `<polygon points="${starPts.join(" ")}" fill="${GOLD}" stroke="${navyC}" stroke-width="${f(1.5 + g.lineStyle * 2.5)}" stroke-linejoin="round"/>` +
    `<circle cx="${f(compCx)}" cy="${f(compCy)}" r="${f(compR * 0.16)}" fill="${navyC}"/>`;
  // Rising arrow tip at the path summit (collection's growth motif).
  const arrowS = lerp(0, 30, g.arrowRise);
  const arrow = arrowS > 4
    ? `<path d="M ${f(capCx + capW * 0.34)} ${f(capCy + capW * 0.3)} L ${f(capCx + capW * 0.34 + arrowS)} ${f(capCy + capW * 0.3 - arrowS)} M ${f(capCx + capW * 0.34 + arrowS * 0.35)} ${f(capCy + capW * 0.3 - arrowS)} L ${f(capCx + capW * 0.34 + arrowS)} ${f(capCy + capW * 0.3 - arrowS)} L ${f(capCx + capW * 0.34 + arrowS)} ${f(capCy + capW * 0.3 - arrowS * 0.35)}" fill="none" stroke="${tealC}" stroke-width="${f(4 + g.arrowRise * 5)}" stroke-linecap="round" stroke-linejoin="round"/>`
    : "";

  const bg = background === "none" ? "" :
    `<rect width="400" height="400" fill="${background}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="Evolved logo: open book, ascending path, graduation cap and stethoscope">${bg}${laurel}${bookEls.join("")}${ribbon}${stepEls}${compass}${arrow}${stetho}${cap}</svg>`;
}

export interface LogoCandidate {
  rank: number; fitness: number; parts: LogoFitnessParts;
  genome: LogoGenome; svg: string;
}

export interface LogoEvolutionResult {
  seed: number; populationSize: number; generations: number;
  initialBest: number; bestFitness: number;
  history: Array<{ generation: number; best: number; average: number }>;
  candidates: LogoCandidate[];
}

/** Seeded run: evolve, then return the distinct hall-of-fame candidates. */
export function evolveLogos(
  seed = 42, generations = 160, populationSize = 140,
): LogoEvolutionResult {
  const ga = new GeneticAlgorithm(logoProblem, {
    ...defaultConfig, seed, populationSize,
    mutationRate: 0.16, crossoverRate: 0.85, elitism: 6,
    islands: 4, migrationInterval: 14, adaptiveMutation: true,
  });
  const initialBest = ga.best.fitness;
  for (let i = 0; i < generations; i++) ga.step();
  const seen = new Set<string>();
  const pool = [
    ...ga.hallOfFame.map((h) => h.genome),
    ...[...ga.population].sort((a, b) => b.fitness - a.fitness).map((i) => i.genome),
    // Earlier champions keep the shortlist from collapsing to near-clones.
    ...[...ga.snapshots].reverse().map((s) => s.genome),
  ];
  const candidates: LogoCandidate[] = [];
  for (const genome of pool) {
    const key = LOGO_GENES.map((k) => genome[k].toFixed(2)).join(",");
    if (seen.has(key)) continue;
    // Keep the shortlist visually distinct, not six near-clones.
    const tooClose = candidates.some((c) => Math.sqrt(
      LOGO_GENES.reduce((sum, k) => sum + (c.genome[k] - genome[k]) ** 2, 0),
    ) < 0.38);
    if (tooClose) continue;
    seen.add(key);
    candidates.push({
      rank: candidates.length + 1,
      fitness: logoFitness(genome),
      parts: logoFitnessParts(genome),
      genome: { ...genome },
      svg: logoSvg(genome),
    });
    if (candidates.length >= 6) break;
  }
  candidates.sort((a, b) => b.fitness - a.fitness);
  candidates.forEach((c, i) => { c.rank = i + 1; });
  return {
    seed, populationSize, generations, initialBest,
    bestFitness: ga.best.fitness,
    history: ga.history.map((h) => ({
      generation: h.generation, best: h.best, average: h.average,
    })),
    candidates,
  };
}
