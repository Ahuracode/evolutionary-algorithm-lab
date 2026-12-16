import { GeneticAlgorithm, defaultConfig, type GaConfig } from "./ga.js";
import { creatureProblem, tspProblem, textProblem, CITIES, TARGET, routeLength, type Creature } from "./problems.js";

type Lang = "fa" | "en";
type Mode = "creatures" | "tsp" | "text";
const T = {
  fa: { title: "آزمایشگاه الگوریتم تکاملی", sub: "انتخاب طبیعی، ترکیب و جهش — زنده در مرورگر", creatures: "مسابقهٔ موجودات", tsp: "مسیر شهرهای ایران", text: "تکامل متن",
    gen: "نسل", best: "بهترین برازندگی", avg: "میانگین", pop: "جمعیت", mut: "نرخ جهش", cross: "نرخ ترکیب", sel: "انتخاب",
    tournament: "مسابقه‌ای", roulette: "چرخ رولت", pause: "توقف", play: "ادامه", step: "یک نسل", reset: "از اول",
    speed: "سرعت", stamina: "استقامت", agility: "چابکی", size: "اندازه", route: "طول مسیر", target: "هدف", champion: "قهرمان نسل" },
  en: { title: "Evolutionary Algorithm Lab", sub: "Natural selection, crossover and mutation — live in your browser", creatures: "Creature race", tsp: "Iranian cities route", text: "Text evolution",
    gen: "Generation", best: "Best fitness", avg: "Average", pop: "Population", mut: "Mutation rate", cross: "Crossover rate", sel: "Selection",
    tournament: "Tournament", roulette: "Roulette", pause: "Pause", play: "Play", step: "Step", reset: "Reset",
    speed: "Speed", stamina: "Stamina", agility: "Agility", size: "Size", route: "Route length", target: "Target", champion: "Generation champion" },
} as const;

let lang: Lang = "fa";
let mode: Mode = "creatures";
let running = true;
let frame = 0;
const config: GaConfig = { ...defaultConfig };
let gaCreatures = new GeneticAlgorithm(creatureProblem, config);
let gaTsp = new GeneticAlgorithm(tspProblem, { ...config, populationSize: 120, mutationRate: 0.05 });
let gaText = new GeneticAlgorithm(textProblem, { ...config, populationSize: 200, mutationRate: 0.03 });
const active = () => (mode === "creatures" ? gaCreatures : mode === "tsp" ? gaTsp : gaText);

const $ = (id: string) => document.getElementById(id)!;
const stage = $("stage") as HTMLCanvasElement;
const chart = $("chart") as HTMLCanvasElement;

function applyLang(): void {
  const t = T[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  $("title").textContent = t.title; $("sub").textContent = t.sub;
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => { el.textContent = t[el.dataset.i18n as keyof typeof t]; });
  $("playBtn").textContent = running ? t.pause : t.play;
}
function resetAll(): void {
  gaCreatures = new GeneticAlgorithm(creatureProblem, config);
  gaTsp = new GeneticAlgorithm(tspProblem, { ...config, populationSize: Math.max(config.populationSize, 100), mutationRate: Math.min(config.mutationRate, 0.06) });
  gaText = new GeneticAlgorithm(textProblem, { ...config, populationSize: Math.max(config.populationSize, 160), mutationRate: Math.min(config.mutationRate, 0.04) });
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
  ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(34, -26 - c.size * 14); ctx.stroke(); // neck
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(40, -30 - c.size * 14, 11, 7, 0.4, 0, 7); ctx.fill(); // head
  ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(34, -36 - c.size * 14); ctx.lineTo(32, -46 - c.size * 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, -37 - c.size * 14); ctx.lineTo(44, -47 - c.size * 14); ctx.stroke(); // ossicones
  ctx.strokeStyle = col; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-25, -4); ctx.quadraticCurveTo(-40, 2, -38, 16); ctx.stroke(); // tail
  ctx.fillStyle = "#18273a"; ctx.beginPath(); ctx.arc(43, -32 - c.size * 14, 2, 0, 7); ctx.fill();
  ctx.restore();
}
function drawStage(): void {
  const ctx = stage.getContext("2d")!;
  const W = stage.width, H = stage.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#fdf8ec"; ctx.fillRect(0, 0, W, H);
  if (mode === "creatures") {
    const top = [...gaCreatures.population].sort((a, b) => b.fitness - a.fitness).slice(0, 8);
    top.forEach((ind, i) => {
      const y = 52 + i * 52;
      ctx.strokeStyle = "#e5d9bd"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, y + 26); ctx.lineTo(W - 20, y + 26); ctx.stroke();
      const progress = ((frame * (0.4 + ind.genome.speed * 1.6) + i * 130) % (W - 140));
      drawCreature(ctx, ind.genome, 70 + progress, y, 0.65 + ind.genome.size * 0.55, frame * 0.35 + i);
      ctx.fillStyle = "#18273a"; ctx.font = "bold 15px system-ui";
      ctx.fillText(`#${i + 1}  ${ind.fitness.toFixed(3)}`, 24, y - 18);
    });
    const champ = top[0].genome, t = T[lang];
    $("detail").innerHTML = `<b>${t.champion}</b> — ${t.speed} ${(champ.speed * 100) | 0}٪ · ${t.stamina} ${(champ.stamina * 100) | 0}٪ · ${t.agility} ${(champ.agility * 100) | 0}٪ · ${t.size} ${(champ.size * 100) | 0}٪`;
  } else if (mode === "tsp") {
    const route = gaTsp.best.genome;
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
    $("detail").innerHTML = `<b>${T[lang].route}:</b> ${routeLength(route).toFixed(1)} · ${route.map((i) => (lang === "fa" ? CITIES[i].fa : CITIES[i].en)).join(" ← ")}`;
  } else {
    const best = gaText.best;
    ctx.textAlign = "center";
    ctx.fillStyle = "#8a7a52"; ctx.font = "600 17px system-ui";
    ctx.fillText(`${T[lang].target}: ${TARGET}`, W / 2, 90);
    ctx.font = "bold 44px ui-monospace, monospace";
    [...best.genome].forEach((ch, i) => {
      ctx.fillStyle = ch === TARGET[i] ? "#15803d" : "#b91c1c";
      ctx.fillText(ch, W / 2 + (i - TARGET.length / 2) * 30 + 15, 190);
    });
    const rows = [...gaText.population].sort((a, b) => b.fitness - a.fitness).slice(1, 7);
    ctx.font = "20px ui-monospace, monospace"; ctx.fillStyle = "#5b6b7f";
    rows.forEach((ind, i) => ctx.fillText(ind.genome, W / 2, 260 + i * 34));
    ctx.textAlign = "start";
    $("detail").innerHTML = `<b>${T[lang].best}:</b> ${(best.fitness * 100).toFixed(0)}٪`;
  }
}
function drawChart(): void {
  const ctx = chart.getContext("2d")!;
  const W = chart.width, H = chart.height, hist = active().history.slice(-160);
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  if (hist.length < 2) return;
  const max = Math.max(...hist.map((h) => h.best)) * 1.05, min = Math.min(...hist.map((h) => h.average)) * 0.9;
  const line = (get: (h: typeof hist[0]) => number, color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath();
    hist.forEach((h, i) => { const x = 8 + (i / (hist.length - 1)) * (W - 16), y = H - 8 - ((get(h) - min) / (max - min || 1)) * (H - 16); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  };
  line((h) => h.best, "#0e7c86"); line((h) => h.average, "#d97706");
}
function syncStats(): void {
  const ga = active(), t = T[lang], last = ga.history[ga.history.length - 1];
  $("stats").innerHTML = `<span>${t.gen}: <b>${ga.generation}</b></span><span>${t.best}: <b>${last.best.toFixed(3)}</b></span><span>${t.avg}: <b>${last.average.toFixed(3)}</b></span>`;
}
function tick(): void {
  frame++;
  if (running && frame % 6 === 0) active().step();
  drawStage(); drawChart(); syncStats();
  requestAnimationFrame(tick);
}
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) => b.addEventListener("click", () => {
  mode = b.dataset.mode as Mode;
  document.querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("on", x === b));
}));
$("langBtn").addEventListener("click", () => { lang = lang === "fa" ? "en" : "fa"; $("langBtn").textContent = lang === "fa" ? "EN" : "فا"; applyLang(); });
$("playBtn").addEventListener("click", () => { running = !running; applyLang(); });
$("stepBtn").addEventListener("click", () => { active().step(); });
$("resetBtn").addEventListener("click", resetAll);
const bind = (id: string, key: "populationSize" | "mutationRate" | "crossoverRate", scale: number) => {
  ($(id) as HTMLInputElement).addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value) / scale;
    config[key] = v; $(id + "Val").textContent = key === "populationSize" ? String(v) : v.toFixed(2);
    if (key === "populationSize") resetAll();
    else { gaCreatures.config[key] = v; gaTsp.config[key] = v; gaText.config[key] = v; }
  });
};
bind("pop", "populationSize", 1); bind("mut", "mutationRate", 100); bind("cross", "crossoverRate", 100);
($("sel") as HTMLSelectElement).addEventListener("change", (e) => {
  config.selection = (e.target as HTMLSelectElement).value as GaConfig["selection"];
  gaCreatures.config.selection = config.selection; gaTsp.config.selection = config.selection; gaText.config.selection = config.selection;
});
applyLang(); tick();
