import { GeneticAlgorithm, defaultConfig, type GaConfig, type RunExport } from "./ga.js";
import { PRESENTATION_STEPS } from "./presentation.js";
import { Nsga2 } from "./pareto.js";
import { runRace, type RaceResult } from "./race.js";
import {
  logoProblem, logoSvg, logoFitnessParts, LogoEvolutionSession,
  LOGO_PATTERN_PRESETS, type LogoGenome, type LogoCandidate,
} from "./logo.js";
import {
  creatureProblem, tspProblem, textProblem, knapsackProblem, rastriginProblem,
  imageProblem, neuroProblem, carProblem, simulateLap, CITIES, TARGET, routeLength, ITEMS,
  KNAPSACK_CAPACITY, knapsackTotals, landscapeValue, targetHue, simulateNeuro,
  type Creature, type Blob, type Car,
} from "./problems.js";

type Lang = "fa" | "en";
type Mode = "creatures" | "tsp" | "text" | "knapsack" | "landscape" | "image" | "neuro" | "race" | "pareto" | "cars" | "logo";
const MODES: Mode[] = ["creatures", "tsp", "text", "knapsack", "landscape", "image", "neuro", "race", "pareto", "cars", "logo"];

const T = {
  fa: { title: "آزمایشگاه الگوریتم تکاملی", sub: "نسخهٔ ۵ — هشت دنیای تکاملی + سکوی شرکتی: داشبورد، قیمت‌گذاری، انبار، تولید، اکسل و API",
    creatures: "مسابقهٔ موجودات", tsp: "مسیر شهرهای ایران", text: "تکامل متن", knapsack: "کوله‌پشتی",
    landscape: "چشم‌انداز راسترین", image: "تکامل تصویر", neuro: "نوروتکامل", race: "مسابقهٔ الگوریتم‌ها", pareto: "چندهدفه پارتو", cars: "ماشین‌های مسابقه‌ای", logo: "🎓 تکامل لوگو", business: "💼 بهینه‌سازی کسب‌وکار",
    gen: "نسل", best: "بهترین برازندگی", avg: "میانگین", diversity: "تنوع", pop: "جمعیت",
    mut: "نرخ جهش", cross: "نرخ ترکیب", sel: "انتخاب", tournament: "مسابقه‌ای", roulette: "چرخ رولت",
    pause: "توقف", play: "ادامه", step: "یک نسل", reset: "از اول", speed: "سرعت", stamina: "استقامت",
    agility: "چابکی", size: "اندازه", route: "طول مسیر", target: "هدف", champion: "قهرمان نسل",
    scrub: "بازپخش تاریخچه", preset: "پیش‌تنظیم", presetBalanced: "متعادل", presetExplorer: "کاوشگر",
    presetIslands: "جزیره‌ای (۴ جزیره)", presetAdaptive: "جهش تطبیقی", presetGreedy: "حریصانه",
    compare: "مقایسهٔ دو تنظیم", share: "اشتراک بذر", exportRun: "خروجی اجرا", importRun: "ورودی اجرا",
    seed: "بذر", hall: "تالار افتخار", keys: "میانبرها:", weight: "وزن", value: "ارزش",
    capacity: "ظرفیت", eaten: "غذای خورده", live: "زنده", replay: "بازپخش نسل",
    compareLabel: "تنظیم دوم (جهش ×۲٫۵)", copied: "لینک کپی شد ✓", racerGa: "الگوریتم ژنتیک", racerGreedy: "حریصانه + جستجوی محلی", racerRandom: "جستجوی تصادفی", racerAnnealing: "شبیه‌سازی تبرید", evaluations: "ارزیابی", winner: "برنده", raceNote: "هر چهار روش روی همان کوله‌پشتی با بودجهٔ برابر ۱۲۰۰۰ ارزیابی و بذر یکسان", volume: "حجم", paretoFront: "جبههٔ پارتو", hypervolume: "ابر‌حجم", paretoNote: "بیشینه‌کردن ارزش و کمینه‌کردن وزن و حجم هم‌زمان با NSGA-II؛ نقطه‌های بزرگ روی جبههٔ پارتو هستند و رنگ یعنی حجم", lap: "زمان دور", power: "قدرت موتور", grip: "چسبندگی", aero: "آیرودینامیک", carWeight: "وزن بدنه", gearing: "ضریب دنده", topSpeed: "سرعت نهایی", present: "▶ حالت ارائه", prev: "قبلی", next: "بعدی", exitPresent: "خروج از ارائه", stepOf: "گام", logoEvolve: "تکامل ۲۰ نسل", logoBreed: "زادگیری از انتخاب‌های من", logoPreset: "خانوادهٔ الگو", logoFavHint: "روی نامزدهای دلخواه کلیک کن، بعد «زادگیری از انتخاب‌های من» را بزن؛ پنج جزیرهٔ چیدمان جدا تکامل پیدا می‌کنند.", logoSvg: "خروجی SVG بهترین", logoPng: "خروجی PNG بهترین", logoNote: "تکامل کیفیت ـ تنوع v7: پنج جزیرهٔ چیدمان، گونه‌زایی، اشتراک برازندگی، آرشیو تازگی با جریمهٔ شباهت به نسخهٔ قبلی و انتخاب پارتو میان سادگی، تطابق الگوی مرجع، تازگی و خوانایی؛ بدون متن، سپر و ضربان" },
  en: { title: "Evolutionary Algorithm Lab", sub: "v5 — eight evolving worlds + company platform: dashboard, pricing, warehouse, scheduling, Excel & API",
    creatures: "Creature race", tsp: "Iranian cities route", text: "Text evolution", knapsack: "Knapsack",
    landscape: "Rastrigin landscape", image: "Image evolution", neuro: "Neuroevolution", race: "Algorithm race", pareto: "Pareto multi-objective", cars: "Racing cars", logo: "🎓 Logo evolution", business: "💼 Business optimisation",
    gen: "Generation", best: "Best fitness", avg: "Average", diversity: "Diversity", pop: "Population",
    mut: "Mutation rate", cross: "Crossover rate", sel: "Selection", tournament: "Tournament", roulette: "Roulette",
    pause: "Pause", play: "Play", step: "Step", reset: "Reset", speed: "Speed", stamina: "Stamina",
    agility: "Agility", size: "Size", route: "Route length", target: "Target", champion: "Generation champion",
    scrub: "History replay", preset: "Preset", presetBalanced: "Balanced", presetExplorer: "Explorer",
    presetIslands: "Islands (×4)", presetAdaptive: "Adaptive mutation", presetGreedy: "Greedy",
    compare: "Compare two configs", share: "Share seed", exportRun: "Export run", importRun: "Import run",
    seed: "Seed", hall: "Hall of fame", keys: "Keys:", weight: "Weight", value: "Value",
    capacity: "Capacity", eaten: "Food eaten", live: "live", replay: "replaying generation",
    compareLabel: "Config B (mutation ×2.5)", copied: "Link copied ✓", racerGa: "Genetic algorithm", racerGreedy: "Greedy + local search", racerRandom: "Random search", racerAnnealing: "Simulated annealing", evaluations: "evaluations", winner: "Winner", raceNote: "All four methods on the same knapsack, equal 12,000-evaluation budget, same seed", volume: "Volume", paretoFront: "Pareto front", hypervolume: "Hypervolume", paretoNote: "Maximise value, minimise weight and volume at once with NSGA-II; big dots are the Pareto front, colour = volume", lap: "Lap time", power: "Engine power", grip: "Grip", aero: "Aero", carWeight: "Body weight", gearing: "Gearing", topSpeed: "Top speed", present: "▶ Presentation mode", prev: "Prev", next: "Next", exitPresent: "Exit presentation", stepOf: "Step", logoEvolve: "Evolve 20 generations", logoBreed: "Breed my favourites", logoPreset: "Pattern family", logoFavHint: "Click favourite candidates, then breed them; five layout islands evolve separately.", logoSvg: "Export best SVG", logoPng: "Export best PNG", logoNote: "Quality-diversity v7: five layout islands, speciation, fitness sharing, novelty archive penalising similarity to the previous shortlist, and Pareto selection over simplicity, reference-pattern match, novelty and readability; no text, shield or heartbeat" },
} as const;

const params = new URLSearchParams(location.search);
let lang: Lang = params.get("lang") === "en" ? "en" : "fa";
let mode: Mode = MODES.includes(params.get("mode") as Mode) ? (params.get("mode") as Mode) : "creatures";
let running = true;
let frame = 0;
let comparing = false;
let scrubbing = false;

const config: GaConfig = {
  ...defaultConfig,
  seed: Number(params.get("seed")) || defaultConfig.seed,
  populationSize: Number(params.get("pop")) || defaultConfig.populationSize,
  mutationRate: Number(params.get("mut")) || defaultConfig.mutationRate,
  crossoverRate: Number(params.get("cross")) || defaultConfig.crossoverRate,
  islands: Number(params.get("islands")) || 1,
  adaptiveMutation: params.get("adaptive") === "1",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyGa = GeneticAlgorithm<any>;
const PROBLEMS: Record<Mode, { problem: never; pop: number; mut: number }> = {
  creatures: { problem: creatureProblem as never, pop: 80, mut: 0.08 },
  tsp: { problem: tspProblem as never, pop: 120, mut: 0.05 },
  text: { problem: textProblem as never, pop: 200, mut: 0.03 },
  knapsack: { problem: knapsackProblem as never, pop: 120, mut: 0.04 },
  landscape: { problem: rastriginProblem as never, pop: 140, mut: 0.12 },
  image: { problem: imageProblem as never, pop: 90, mut: 0.1 },
  neuro: { problem: neuroProblem as never, pop: 110, mut: 0.08 },
  race: { problem: knapsackProblem as never, pop: 100, mut: 0.04 },
  pareto: { problem: knapsackProblem as never, pop: 120, mut: 0.04 },
  cars: { problem: carProblem as never, pop: 100, mut: 0.08 },
  logo: { problem: logoProblem as never, pop: 140, mut: 0.16 },
};
function makeGa(m: Mode, cfg: GaConfig): AnyGa {
  const p = PROBLEMS[m];
  return new GeneticAlgorithm(p.problem, {
    ...cfg,
    populationSize: Math.max(cfg.populationSize, p.pop),
    mutationRate: cfg.mutationRate === defaultConfig.mutationRate ? p.mut : cfg.mutationRate,
  });
}
const gas = {} as Record<Mode, AnyGa>;
const shadows = {} as Record<Mode, AnyGa>;
for (const m of MODES) {
  gas[m] = makeGa(m, config);
  shadows[m] = makeGa(m, { ...config, mutationRate: Math.min(0.5, config.mutationRate * 2.5 + 0.05) });
}
let raceCache: RaceResult | null = null;
let raceSeed = -1;
function race(): RaceResult { if (!raceCache || raceSeed !== config.seed) { raceCache = runRace(config.seed); raceSeed = config.seed; } return raceCache; }
let nsga = new Nsga2(120, config.seed);
const active = (): AnyGa => gas[mode];
const shadow = (): AnyGa => shadows[mode];

const $ = (id: string) => document.getElementById(id)!;
const logoImageCache = new Map<string, HTMLImageElement>();
let logoSession = new LogoEvolutionSession(config.seed, 180);
let logoCandidateCache: LogoCandidate[] = logoSession.candidates(12);
const logoFavorites = new Set<number>();
let logoCardsKey = "";
function refreshLogoCandidates(): void {
  logoCandidateCache = logoSession.candidates(12);
  logoFavorites.clear();
}
const stage = $("stage") as HTMLCanvasElement;
const chart = $("chart") as HTMLCanvasElement;

function applyLang(): void {
  const t = T[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  $("title").textContent = t.title; $("sub").textContent = t.sub;
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    el.textContent = t[el.dataset.i18n as keyof typeof t];
  });
  $("playBtn").textContent = running ? t.pause : t.play;
  $("compareBtn").classList.toggle("on", comparing);
  document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) =>
    b.classList.toggle("on", b.dataset.mode === mode));
}
function resetAll(): void {
  for (const m of MODES) {
    gas[m] = makeGa(m, config);
    shadows[m] = makeGa(m, { ...config, mutationRate: Math.min(0.5, config.mutationRate * 2.5 + 0.05) });
  }
  scrubbing = false;
  nsga = new Nsga2(120, config.seed);
  logoSession = new LogoEvolutionSession(config.seed, 180);
  refreshLogoCandidates();
}
function displayGenome(): unknown {
  const ga = active();
  if (scrubbing && ga.snapshots.length) {
    const idx = Math.min(Number(($("scrub") as HTMLInputElement).value), ga.snapshots.length - 1);
    return ga.snapshots[idx].genome;
  }
  return ga.best.genome;
}

function drawCreature(ctx: CanvasRenderingContext2D, c: Creature, x: number, y: number, s: number, legPhase: number): void {
  const col = `hsl(${c.hue} 70% 55%)`, dark = `hsl(${c.hue} 60% 35%)`;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (const [lx, ph] of [[-14, 0], [-6, Math.PI], [12, Math.PI], [20, 0]] as const) {
    ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + Math.sin(legPhase + ph) * 8, 24); ctx.stroke();
  }
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(34, -26 - c.size * 14); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(40, -30 - c.size * 14, 11, 7, 0.4, 0, 7); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(34, -36 - c.size * 14); ctx.lineTo(32, -46 - c.size * 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, -37 - c.size * 14); ctx.lineTo(44, -47 - c.size * 14); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-25, -4); ctx.quadraticCurveTo(-40, 2, -38, 16); ctx.stroke();
  ctx.fillStyle = "#18273a"; ctx.beginPath(); ctx.arc(43, -32 - c.size * 14, 2, 0, 7); ctx.fill();
  ctx.restore();
}

function drawStage(): void {
  const ctx = stage.getContext("2d")!;
  const W = stage.width, H = stage.height, t = T[lang];
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#fdf8ec"; ctx.fillRect(0, 0, W, H);
  const genome = displayGenome();

  if (mode === "creatures") {
    const top = [...gas.creatures.population].sort((a, b) => b.fitness - a.fitness).slice(0, 8);
    top.forEach((ind, i) => {
      const y = 52 + i * 52;
      ctx.strokeStyle = "#e5d9bd"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, y + 26); ctx.lineTo(W - 20, y + 26); ctx.stroke();
      const progress = (frame * (0.4 + ind.genome.speed * 1.6) + i * 130) % (W - 140);
      drawCreature(ctx, ind.genome, 70 + progress, y, 0.65 + ind.genome.size * 0.55, frame * 0.35 + i);
      ctx.fillStyle = "#18273a"; ctx.font = "bold 15px system-ui";
      ctx.fillText(`#${i + 1}  ${ind.fitness.toFixed(3)}`, 24, y - 18);
    });
    const champ = genome as Creature;
    $("detail").innerHTML = `<b>${t.champion}</b> — ${t.speed} ${(champ.speed * 100) | 0}٪ · ${t.stamina} ${(champ.stamina * 100) | 0}٪ · ${t.agility} ${(champ.agility * 100) | 0}٪ · ${t.size} ${(champ.size * 100) | 0}٪`;
  } else if (mode === "tsp") {
    const route = genome as number[];
    const px = (c: { x: number; y: number }) => [60 + (c.x / 100) * (W - 120), 30 + (c.y / 100) * (H - 70)] as const;
    ctx.strokeStyle = "#0e7c86"; ctx.lineWidth = 3; ctx.beginPath();
    route.forEach((ci, i) => { const [x, y] = px(CITIES[ci]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath(); ctx.stroke();
    CITIES.forEach((c, i) => {
      const [x, y] = px(c);
      ctx.fillStyle = i === route[0] ? "#d97706" : "#18273a";
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
      ctx.font = "bold 14px system-ui"; ctx.fillText(lang === "fa" ? c.fa : c.en, x + 9, y + 4);
    });
    $("detail").innerHTML = `<b>${t.route}:</b> ${routeLength(route).toFixed(1)} · ${route.map((i) => (lang === "fa" ? CITIES[i].fa : CITIES[i].en)).join(" ← ")}`;
  } else if (mode === "text") {
    const best = genome as string;
    ctx.textAlign = "center";
    ctx.fillStyle = "#8a7a52"; ctx.font = "600 17px system-ui";
    ctx.fillText(`${t.target}: ${TARGET}`, W / 2, 90);
    ctx.font = "bold 44px ui-monospace, monospace";
    [...best].forEach((ch, i) => {
      ctx.fillStyle = ch === TARGET[i] ? "#15803d" : "#b91c1c";
      ctx.fillText(ch, W / 2 + (i - TARGET.length / 2) * 30 + 15, 190);
    });
    const rows = [...gas.text.population].sort((a, b) => b.fitness - a.fitness).slice(1, 7);
    ctx.font = "20px ui-monospace, monospace"; ctx.fillStyle = "#5b6b7f";
    rows.forEach((ind, i) => ctx.fillText(ind.genome as string, W / 2, 260 + i * 34));
    ctx.textAlign = "start";
    $("detail").innerHTML = `<b>${t.best}:</b> ${(gas.text.best.fitness * 100).toFixed(0)}٪`;
  } else if (mode === "knapsack") {
    const g = genome as boolean[];
    const { weight, value } = knapsackTotals(g);
    const cols = 6, cw = (W - 80) / cols, chh = 92;
    ITEMS.forEach((item, i) => {
      const x = 40 + (i % cols) * cw, y = 36 + Math.floor(i / cols) * chh;
      ctx.globalAlpha = g[i] ? 1 : 0.28;
      ctx.fillStyle = `hsl(${item.hue} 65% 82%)`;
      ctx.strokeStyle = g[i] ? "#0e7c86" : "#b8a888"; ctx.lineWidth = g[i] ? 3.5 : 1.5;
      ctx.beginPath(); ctx.roundRect(x + 5, y, cw - 10, chh - 14, 12); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#18273a"; ctx.font = "bold 15px system-ui"; ctx.textAlign = "center";
      ctx.fillText(lang === "fa" ? item.fa : item.en, x + cw / 2, y + 30);
      ctx.font = "14px system-ui";
      ctx.fillText(`${t.weight} ${item.weight} · ${t.value} ${item.value}`, x + cw / 2, y + 54);
      ctx.textAlign = "start";
    });
    const ratio = Math.min(1, weight / KNAPSACK_CAPACITY);
    ctx.fillStyle = "#e5d9bd"; ctx.beginPath(); ctx.roundRect(40, H - 44, W - 80, 20, 10); ctx.fill();
    ctx.fillStyle = weight > KNAPSACK_CAPACITY ? "#b91c1c" : "#0e7c86";
    ctx.beginPath(); ctx.roundRect(40, H - 44, (W - 80) * ratio, 20, 10); ctx.fill();
    $("detail").innerHTML = `<b>${t.weight}:</b> ${weight}/${KNAPSACK_CAPACITY} · <b>${t.value}:</b> ${value}`;
  } else if (mode === "landscape") {
    const cell = 10;
    for (let gx = 0; gx < W / cell; gx++) for (let gy = 0; gy < H / cell; gy++) {
      const x = (gx * cell / W) * 10.24 - 5.12, y = (gy * cell / H) * 10.24 - 5.12;
      const v = landscapeValue("rastrigin", x, y) / 80;
      ctx.fillStyle = `hsl(${240 - v * 240} 75% ${72 - v * 38}%)`;
      ctx.fillRect(gx * cell, gy * cell, cell, cell);
    }
    const toPx = (v: number, size: number) => ((v + 5.12) / 10.24) * size;
    for (const ind of gas.landscape.population) {
      const [x, y] = ind.genome as number[];
      ctx.fillStyle = "rgba(24,39,58,.55)";
      ctx.beginPath(); ctx.arc(toPx(x, W), toPx(y, H), 3, 0, 7); ctx.fill();
    }
    const [bx, by] = genome as number[];
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#18273a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(toPx(bx, W), toPx(by, H), 9, 0, 7); ctx.fill(); ctx.stroke();
    $("detail").innerHTML = `<b>Rastrigin f(${bx.toFixed(2)}, ${by.toFixed(2)}) = ${landscapeValue("rastrigin", bx, by).toFixed(3)}</b> · global min f(0,0)=0`;
  } else if (mode === "image") {
    const half = W / 2 - 30;
    const paintTarget = (ox: number) => {
      for (let i = 0; i < 46; i++) for (let j = 0; j < 40; j++) {
        ctx.fillStyle = `hsl(${targetHue(i / 46, j / 40)} 70% 60%)`;
        ctx.fillRect(ox + (i / 46) * half, 40 + (j / 40) * (H - 110), half / 46 + 1, (H - 110) / 40 + 1);
      }
    };
    paintTarget(20);
    ctx.fillStyle = "#fff";
    ctx.fillRect(W / 2 + 10, 40, half, H - 110);
    for (const b of genome as Blob[]) {
      ctx.fillStyle = `hsla(${b.hue} 75% 55% / ${b.alpha})`;
      ctx.beginPath();
      ctx.ellipse(W / 2 + 10 + b.x * half, 40 + b.y * (H - 110), b.rx * half, b.ry * (H - 110), 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "#18273a"; ctx.font = "bold 16px system-ui"; ctx.textAlign = "center";
    ctx.fillText(t.target, 20 + half / 2, 28);
    ctx.fillText(t.champion, W / 2 + 10 + half / 2, 28);
    ctx.textAlign = "start";
    $("detail").innerHTML = `<b>${t.best}:</b> ${(gas.image.best.fitness * 100).toFixed(1)}٪`;
  } else if (mode === "race") {
    const result = race();
    const colors: Record<string, string> = { ga: "#0e7c86", greedy: "#d97706", random: "#94a3b8", annealing: "#7c3aed" };
    const labels: Record<string, string> = { ga: t.racerGa, greedy: t.racerGreedy, random: t.racerRandom, annealing: t.racerAnnealing };
    const maxV = Math.max(...result.racers.map((r) => r.value)) * 1.08;
    const x0 = 70, x1 = W - 30, y0 = 46, y1 = H - 64;
    ctx.strokeStyle = "#cbbd97"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = "#5b6b7f"; ctx.font = "13px system-ui";
    ctx.fillText(`${t.evaluations} → ${result.budget}`, x1 - 150, H - 34);
    ctx.fillText(t.value, 18, y0 - 14);
    for (const r of result.racers) {
      ctx.strokeStyle = colors[r.kind]; ctx.lineWidth = r.kind === result.winner ? 4.5 : 3;
      ctx.beginPath();
      r.series.forEach((pt, i) => {
        const x = x0 + (pt.evaluations / result.budget) * (x1 - x0);
        const y = y1 - (Math.max(0, pt.best) / maxV) * (y1 - y0);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
    }
    result.racers.forEach((r, i) => {
      ctx.fillStyle = colors[r.kind];
      ctx.fillRect(84, 58 + i * 26, 22, 8);
      ctx.fillStyle = "#18273a"; ctx.font = "bold 15px system-ui";
      ctx.fillText(`${labels[r.kind]} — ${r.value}${r.kind === result.winner ? " 🏆" : ""}`, 114, 68 + i * 26);
    });
    $("detail").innerHTML = `<b>${t.raceNote}</b><br>` + result.racers.map((r) =>
      `${labels[r.kind]}: <b>${t.value} ${r.value}</b> · ${t.weight} ${r.weight}/${KNAPSACK_CAPACITY} · ${r.evaluations} ${t.evaluations}`).join("<br>")
      + `<br>🏆 <b>${t.winner}: ${labels[result.winner]}</b>`;
  } else if (mode === "pareto") {
    const x0 = 76, x1 = W - 40, y0 = 44, y1 = H - 66;
    const maxW = 95, maxV = 230;
    ctx.strokeStyle = "#cbbd97"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = "#5b6b7f"; ctx.font = "13px system-ui";
    ctx.fillText(`${t.weight} →`, x1 - 70, H - 36);
    ctx.fillText(`${t.value} ↑`, 16, y0 - 14);
    const px = (w: number) => x0 + (w / maxW) * (x1 - x0);
    const py = (v: number) => y1 - (v / maxV) * (y1 - y0);
    const front = nsga.front;
    ctx.strokeStyle = "#0e7c86"; ctx.lineWidth = 3; ctx.beginPath();
    front.forEach((ind, i) => { i ? ctx.lineTo(px(ind.objectives.weight), py(ind.objectives.value)) : ctx.moveTo(px(ind.objectives.weight), py(ind.objectives.value)); });
    ctx.stroke();
    for (const ind of nsga.population) {
      const o = ind.objectives, onFront = ind.rank === 0;
      ctx.fillStyle = `hsl(${210 - Math.min(1, o.volume / 90) * 180} 75% ${onFront ? 45 : 68}%)`;
      ctx.beginPath(); ctx.arc(px(o.weight), py(o.value), onFront ? 7 : 4, 0, 7); ctx.fill();
      if (onFront) { ctx.strokeStyle = "#18273a"; ctx.lineWidth = 1.6; ctx.stroke(); }
    }
    const bestValue = Math.max(...front.map((i) => i.objectives.value));
    const lightest = Math.min(...front.map((i) => i.objectives.weight));
    $("detail").innerHTML = `<b>${t.paretoNote}</b><br>${t.paretoFront}: <b>${front.length}</b> · ${t.hypervolume}: <b>${nsga.hypervolume().toFixed(0)}</b> · ${t.value} ↑ ${bestValue} · ${t.weight} ↓ ${lightest}<br>`
      + front.slice(0, 6).map((i) => `${t.value} ${i.objectives.value} · ${t.weight} ${i.objectives.weight} · ${t.volume} ${i.objectives.volume}`).join(" &nbsp;|&nbsp; ");
  } else if (mode === "cars") {
    const cx = W / 2, cy = H / 2 + 6, rx = W * 0.4, ry = H * 0.36;
    const trackPoint = (u: number): [number, number] => {
      const a = u * Math.PI * 2;
      const wobble = 1 + 0.14 * Math.sin(a * 3 + 1.2) + 0.07 * Math.sin(a * 5);
      return [cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble];
    };
    ctx.strokeStyle = "#3f4a5a"; ctx.lineWidth = 46; ctx.lineJoin = "round"; ctx.beginPath();
    for (let i = 0; i <= 140; i++) { const [x, y] = trackPoint(i / 140); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = "#fdf8ec"; ctx.lineWidth = 3; ctx.setLineDash([16, 14]); ctx.beginPath();
    for (let i = 0; i <= 140; i++) { const [x, y] = trackPoint(i / 140); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    const top = [...gas.cars.population].sort((a, b) => b.fitness - a.fitness).slice(0, 8);
    top.forEach((ind, i) => {
      const car = ind.genome as Car;
      const lap = simulateLap(car).lapTime;
      const u = ((frame * 0.004 * (62 / lap)) + i * 0.11) % 1;
      const [x, y] = trackPoint(u);
      const [nx, ny] = trackPoint((u + 0.004) % 1);
      const angle = Math.atan2(ny - y, nx - x);
      const len = 30 + car.weight * 16, wid = 13 + car.grip * 7;
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.fillStyle = "#18273a";
      for (const [wx, wy] of [[-len / 3, -wid / 2 - 3], [len / 3, -wid / 2 - 3], [-len / 3, wid / 2], [len / 3, wid / 2]] as const) {
        ctx.fillRect(wx - 5, wy, 10, 5);
      }
      ctx.fillStyle = `hsl(${car.hue} 75% 52%)`;
      ctx.beginPath(); ctx.roundRect(-len / 2, -wid / 2, len, wid, 6); ctx.fill();
      ctx.fillStyle = `hsl(${car.hue} 70% 34%)`;
      ctx.beginPath(); ctx.roundRect(-len * 0.16, -wid * 0.36, len * 0.34, wid * 0.72, 5); ctx.fill();
      // rear wing grows with aero
      ctx.fillRect(-len / 2 - 4, -wid / 2 - car.aero * 7, 5, wid + car.aero * 14);
      ctx.restore();
      ctx.fillStyle = "#18273a"; ctx.font = "bold 13px system-ui";
      ctx.fillText(`#${i + 1}`, x + 12, y - 12);
    });
    const champ = genome as Car;
    const sim = simulateLap(champ);
    $("detail").innerHTML = `<b>${t.champion}</b> — ${t.lap} <b>${sim.lapTime.toFixed(2)}s</b> · ${t.topSpeed} ${sim.topSpeed.toFixed(0)} · ${t.power} ${(champ.power * 100) | 0}٪ · ${t.grip} ${(champ.grip * 100) | 0}٪ · ${t.aero} ${(champ.aero * 100) | 0}٪ · ${t.carWeight} ${(champ.weight * 100) | 0}٪ · ${t.gearing} ${(champ.gearing * 100) | 0}٪`;
  } else if (mode === "logo") {
    const champ = logoCandidateCache[0]?.genome ?? genome as LogoGenome;
    const parts = logoFitnessParts(champ);
    const drawLogo = (g: LogoGenome, x: number, y: number, size: number) => {
      const key = JSON.stringify(g);
      let img = logoImageCache.get(key);
      if (!img) {
        img = new Image();
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(logoSvg(g));
        logoImageCache.set(key, img);
        if (logoImageCache.size > 80) logoImageCache.clear();
      }
      if (img.complete) ctx.drawImage(img, x, y, size, size);
    };
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#18273a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(28, 28, 424, 424, 18); ctx.fill(); ctx.stroke();
    drawLogo(champ, 40, 40, 400);
    const top = logoCandidateCache.slice(0, 6);
    top.forEach((ind, i) => {
      const x = 486 + (i % 3) * 142, y = 36 + Math.floor(i / 3) * 214;
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#cbbd97";
      ctx.beginPath(); ctx.roundRect(x, y, 132, 196, 12); ctx.fill(); ctx.stroke();
      drawLogo(ind.genome, x + 6, y + 6, 120);
      ctx.fillStyle = "#18273a"; ctx.font = "bold 15px system-ui"; ctx.textAlign = "center";
      ctx.fillText(`#${i + 1} · ${ind.fitness.toFixed(3)}`, x + 66, y + 158);
      ctx.font = "12px system-ui";
      ctx.fillText(`${ind.layout} · ${t.gen} ${logoSession.generation}`, x + 66, y + 178);
      ctx.textAlign = "start";
    });
    $("detail").innerHTML = `<b>${t.logoNote}</b><br>` +
      `${t.best}: <b>${parts.total.toFixed(3)}</b> · simplicity ${parts.simplicity.toFixed(2)} · pattern ${parts.pattern.toFixed(2)} · novelty ${(logoCandidateCache[0]?.novelty ?? 0).toFixed(2)} · readability ${parts.readability.toFixed(2)} · archive ${logoSession.archive.length}`;
  } else {
    const sim = simulateNeuro(genome as number[]);
    ctx.strokeStyle = "#e5d9bd"; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo((W / 6) * i, 20); ctx.lineTo((W / 6) * i, H - 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, (H / 6) * i); ctx.lineTo(W - 20, (H / 6) * i); ctx.stroke();
    }
    ctx.strokeStyle = "#0e7c86"; ctx.lineWidth = 3; ctx.beginPath();
    sim.path.forEach(([x, y], i) => { i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H); });
    ctx.stroke();
    for (const [x, y] of sim.food) {
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.arc(x * W, y * H, 9, 0, 7); ctx.fill();
    }
    const [lx, ly] = sim.path[sim.path.length - 1];
    ctx.fillStyle = "#18273a";
    ctx.beginPath(); ctx.arc(lx * W, ly * H, 11, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(lx * W + 3, ly * H - 3, 3.5, 0, 7); ctx.fill();
    $("detail").innerHTML = `<b>${t.eaten}:</b> ${sim.eaten} · <b>${t.best}:</b> ${gas.neuro.best.fitness.toFixed(2)}`;
  }
}

function drawChart(): void {
  const ctx = chart.getContext("2d")!;
  const W = chart.width, H = chart.height;
  const hist = (mode === "logo" ? logoSession.history : active().history).slice(-180);
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  if (hist.length < 2) return;
  const all = comparing ? [...hist, ...shadow().history.slice(-180)] : hist;
  const max = Math.max(...all.map((h) => h.best)) * 1.05;
  const min = Math.min(...all.map((h) => h.average)) * 0.9;
  const line = (data: typeof hist, get: (h: typeof hist[0]) => number, color: string, dash: number[] = []) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.setLineDash(dash); ctx.beginPath();
    data.forEach((h, i) => {
      const x = 8 + (i / Math.max(1, data.length - 1)) * (W - 16);
      const y = H - 22 - ((get(h) - min) / (max - min || 1)) * (H - 34);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke(); ctx.setLineDash([]);
  };
  line(hist, (h) => h.best, "#0e7c86");
  line(hist, (h) => h.average, "#d97706");
  // Diversity on its own normalised scale (bottom band).
  const dMax = Math.max(...hist.map((h) => h.diversity), 0.01);
  line(hist, (h) => min + (h.diversity / dMax) * (max - min) * 0.35, "#7c3aed");
  if (comparing) line(shadow().history.slice(-180), (h) => h.best, "#b91c1c", [6, 4]);
  ctx.fillStyle = "#5b6b7f"; ctx.font = "12px system-ui";
  ctx.fillText(`${T[lang].best} · ${T[lang].avg} · ${T[lang].diversity}`, 8, H - 6);
}

function syncStats(): void {
  const ga = active(), t = T[lang];
  const last = mode === "logo"
    ? logoSession.history[logoSession.history.length - 1]
    : ga.history[ga.history.length - 1];
  $("stats").innerHTML =
    `<span>${t.gen}: <b>${mode === "logo" ? logoSession.generation : ga.generation}</b></span>` +
    `<span>${t.best}: <b>${last.best.toFixed(3)}</b></span>` +
    `<span>${t.avg}: <b>${last.average.toFixed(3)}</b></span>` +
    `<span>${t.diversity}: <b>${last.diversity.toFixed(3)}</b></span>`;
  $("compareStats").textContent = comparing
    ? `${t.compareLabel}: ${t.best} ${shadow().best.fitness.toFixed(3)} · ${t.gen} ${shadow().generation}`
    : "";
  const scrub = $("scrub") as HTMLInputElement;
  scrub.max = String(Math.max(0, ga.snapshots.length - 1));
  if (!scrubbing) scrub.value = scrub.max;
  $("scrubVal").textContent = scrubbing
    ? `${t.replay} ${ga.snapshots[Number(scrub.value)]?.generation ?? 0}`
    : t.live;
  $("logoPanel").hidden = mode !== "logo";
  if (mode === "logo") {
    const cardsKey = `${logoSession.generation}|${[...logoFavorites].join(",")}|${logoCandidateCache[0]?.fitness}`;
    if (cardsKey === logoCardsKey) { /* cards already current */ }
    else {
    logoCardsKey = cardsKey;
    $("logoCandidates").innerHTML = logoCandidateCache.map((ind, i) =>
      `<button type="button" data-logo-fav="${i}" aria-pressed="${logoFavorites.has(i)}" ` +
      `style="margin:0;text-align:center;background:#fff;border:${logoFavorites.has(i) ? "3px solid #0e7c86" : "1px solid #cbbd97"};border-radius:12px;padding:6px;cursor:pointer">` +
      `<img alt="Evolved logo candidate ${i + 1}" style="width:100%;height:auto" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(ind.svg)}">` +
      `<span><b>#${i + 1}</b> ${ind.layout}<br>${ind.fitness.toFixed(3)} · novelty ${ind.novelty.toFixed(2)}</span></button>`).join("");
    document.querySelectorAll<HTMLButtonElement>("[data-logo-fav]").forEach((b) =>
      b.addEventListener("click", () => {
        const i = Number(b.dataset.logoFav);
        if (logoFavorites.has(i)) logoFavorites.delete(i); else logoFavorites.add(i);
        logoCardsKey = "";
        syncStats();
      }));
    }
  }
  $("hall").innerHTML = ga.hallOfFame.slice(0, 5)
    .map((h) => `<li>${t.gen} ${h.generation} — ${h.fitness.toFixed(3)}</li>`).join("");
}


// --- Presentation mode (stage 4) ---
let presenting = false;
let presentStep = 0;
let presentFrames = 0;
function showPresentStep(): void {
  const step = PRESENTATION_STEPS[presentStep];
  setMode(step.mode as Mode);
  running = true;
  presentFrames = 0;
  $("presentPanel").hidden = false;
  $("presentTitle").textContent = step.title[lang];
  $("presentText").textContent = step.narration[lang];
  $("presentProgress").textContent =
    `${T[lang].stepOf} ${presentStep + 1}/${PRESENTATION_STEPS.length}`;
  applyLang();
}
function startPresentation(): void { presenting = true; presentStep = 0; showPresentStep(); }
function stopPresentation(): void { presenting = false; $("presentPanel").hidden = true; }
function advancePresentation(dir: number): void {
  presentStep += dir;
  if (presentStep >= PRESENTATION_STEPS.length) { stopPresentation(); return; }
  if (presentStep < 0) presentStep = 0;
  showPresentStep();
}
$("presentBtn").addEventListener("click", startPresentation);
$("presentNext").addEventListener("click", () => advancePresentation(1));
$("presentPrev").addEventListener("click", () => advancePresentation(-1));
$("presentExit").addEventListener("click", stopPresentation);
if (params.get("present") === "1") setTimeout(startPresentation, 300);

function tick(): void {
  frame++;
  if (running && frame % 6 === 0) {
    if (mode === "logo") {
      if (frame % 18 === 0) { logoSession.step(1); refreshLogoCandidates(); }
    } else {
      if (mode === "pareto") nsga.step();
      active().step();
      if (comparing) shadow().step();
    }
  }
  if (presenting && ++presentFrames >= PRESENTATION_STEPS[presentStep].seconds * 60) {
    advancePresentation(1);
  }
  drawStage(); drawChart(); syncStats();
  requestAnimationFrame(tick);
}

function setMode(m: Mode): void { mode = m; scrubbing = false; applyLang(); }

document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) =>
  b.addEventListener("click", () => setMode(b.dataset.mode as Mode)));
$("langBtn").addEventListener("click", () => {
  lang = lang === "fa" ? "en" : "fa";
  $("langBtn").textContent = lang === "fa" ? "EN" : "فا";
  applyLang();
  if (presenting) showPresentStep();
});
$("playBtn").addEventListener("click", () => { running = !running; applyLang(); });
$("stepBtn").addEventListener("click", () => {
  if (mode === "logo") { logoSession.step(1); refreshLogoCandidates(); return; }
  if (mode === "pareto") nsga.step(); active().step(); if (comparing) shadow().step();
});
$("resetBtn").addEventListener("click", resetAll);
$("compareBtn").addEventListener("click", () => { comparing = !comparing; applyLang(); });
$("scrub").addEventListener("input", (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  scrubbing = v < active().snapshots.length - 1;
});

const PRESETS: Record<string, Partial<GaConfig>> = {
  balanced: { islands: 1, adaptiveMutation: false, mutationRate: 0.08, crossoverRate: 0.85, selection: "tournament" },
  explorer: { islands: 1, adaptiveMutation: false, mutationRate: 0.22, crossoverRate: 0.6, selection: "roulette" },
  islands: { islands: 4, migrationInterval: 12, adaptiveMutation: false, mutationRate: 0.08 },
  adaptive: { islands: 2, adaptiveMutation: true, mutationRate: 0.05 },
  greedy: { islands: 1, adaptiveMutation: false, mutationRate: 0.02, crossoverRate: 0.95, selection: "tournament", tournamentSize: 7 },
};
$("preset").addEventListener("change", (e) => {
  Object.assign(config, PRESETS[(e.target as HTMLSelectElement).value]);
  ($("mut") as HTMLInputElement).value = String(Math.round(config.mutationRate * 100));
  $("mutVal").textContent = config.mutationRate.toFixed(2);
  ($("cross") as HTMLInputElement).value = String(Math.round(config.crossoverRate * 100));
  $("crossVal").textContent = config.crossoverRate.toFixed(2);
  ($("sel") as HTMLSelectElement).value = config.selection;
  resetAll();
});

const bind = (id: string, key: "populationSize" | "mutationRate" | "crossoverRate", scale: number) => {
  ($(id) as HTMLInputElement).addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value) / scale;
    config[key] = v;
    $(id + "Val").textContent = key === "populationSize" ? String(v) : v.toFixed(2);
    if (key === "populationSize") resetAll();
    else for (const m of MODES) { gas[m].config[key] = v; shadows[m].config[key] = v; }
  });
};
bind("pop", "populationSize", 1); bind("mut", "mutationRate", 100); bind("cross", "crossoverRate", 100);
($("sel") as HTMLSelectElement).addEventListener("change", (e) => {
  config.selection = (e.target as HTMLSelectElement).value as GaConfig["selection"];
  for (const m of MODES) { gas[m].config.selection = config.selection; shadows[m].config.selection = config.selection; }
});
($("seed") as HTMLInputElement).value = String(config.seed);
$("seed").addEventListener("change", (e) => {
  config.seed = Number((e.target as HTMLInputElement).value) || 42;
  resetAll();
});

$("logoEvolveBtn").addEventListener("click", () => {
  logoSession.step(20); refreshLogoCandidates();
});
$("logoBreedBtn").addEventListener("click", () => {
  const favorites = [...logoFavorites]
    .map((i) => logoCandidateCache[i]?.genome).filter(Boolean) as LogoGenome[];
  if (!favorites.length) return;
  logoSession.breedFavorites(favorites, 12);
  refreshLogoCandidates();
});
$("logoPreset").addEventListener("change", (e) => {
  const v = (e.target as HTMLSelectElement).value;
  if (v === "") return;
  logoSession.breedFavorites([LOGO_PATTERN_PRESETS[Number(v)].genome], 8);
  refreshLogoCandidates();
});
$("logoSvgBtn").addEventListener("click", () => {
  const blob = new Blob([logoCandidateCache[0].svg], { type: "image/svg+xml" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `evolved-logo-gen${logoSession.generation}.svg`;
  a.click(); URL.revokeObjectURL(a.href);
});
$("logoPngBtn").addEventListener("click", () => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 1024;
    c.getContext("2d")!.drawImage(img, 0, 0, 1024, 1024);
    c.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `evolved-logo-gen${logoSession.generation}.png`;
      a.click(); URL.revokeObjectURL(a.href);
    }, "image/png");
  };
  img.src = "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(logoCandidateCache[0].svg);
});
$("shareBtn").addEventListener("click", async () => {
  const p = new URLSearchParams({
    mode, lang, seed: String(config.seed), pop: String(config.populationSize),
    mut: String(config.mutationRate), cross: String(config.crossoverRate),
    islands: String(config.islands), adaptive: config.adaptiveMutation ? "1" : "0",
  });
  const url = `${location.origin}${location.pathname}?${p}`;
  history.replaceState(null, "", url);
  try { await navigator.clipboard.writeText(url); $("shareBtn").textContent = T[lang].copied; }
  catch { /* clipboard unavailable: URL bar already updated */ }
  setTimeout(applyLang, 1600);
});
$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ mode, run: active().exportRun() }, null, 2)],
    { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ga-run-${mode}-gen${active().generation}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});
$("importBtn").addEventListener("click", () => ($("importFile") as HTMLInputElement).click());
$("importFile").addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const data = JSON.parse(await file.text()) as { mode: Mode; run: RunExport<unknown> };
  if (MODES.includes(data.mode)) setMode(data.mode);
  active().importRun(data.run);
  scrubbing = false;
});

document.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).tagName === "INPUT" && (e.target as HTMLInputElement).type === "number") return;
  if (e.code === "Space") { e.preventDefault(); running = !running; applyLang(); }
  else if (e.key === "n" || e.key === "N") { active().step(); if (comparing) shadow().step(); }
  else if (e.key === "r" || e.key === "R") resetAll();
  else if (e.key === "l" || e.key === "L") $("langBtn").click();
  else if (/^[1-9]$/.test(e.key)) setMode(MODES[Number(e.key) - 1]);
  else if (e.key === "0") setMode("cars");
});

($("pop") as HTMLInputElement).value = String(config.populationSize);
$("popVal").textContent = String(config.populationSize);
applyLang();
tick();

document.getElementById("bizNav")?.addEventListener("click", () =>
  document.getElementById("business")?.scrollIntoView({ behavior: "smooth" }));
document.getElementById("coNav")?.addEventListener("click", () =>
  document.getElementById("company")?.scrollIntoView({ behavior: "smooth" }));
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* offline is optional */ });
}
