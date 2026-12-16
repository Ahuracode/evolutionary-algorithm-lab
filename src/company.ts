import { GeneticAlgorithm, defaultConfig, type Problem } from "./ga.js";
import {
  parseCsv, toCsv, savingsPercent, type CsvError, type ParseResult,
  type OptimizerOptions,
} from "./business.js";

/**
 * Company platform (v5): dynamic pricing, warehouse slotting and
 * production scheduling on the same seeded GA engine, plus the pure
 * logic behind the management dashboard, demo roles/audit, Excel
 * (.xlsx) import/export and Google Sheets CSV links.
 */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
function runGa<G>(problem: Problem<G>, opts: OptimizerOptions, pop: number, gens: number, mut: number) {
  const ga = new GeneticAlgorithm(problem, {
    ...defaultConfig, seed: opts.seed ?? 42,
    populationSize: opts.populationSize ?? pop,
    mutationRate: opts.mutationRate ?? mut,
    crossoverRate: 0.9, elitism: 6, tournamentSize: 4,
    islands: 2, migrationInterval: 15, adaptiveMutation: true,
  });
  const generations = opts.generations ?? gens;
  for (let i = 0; i < generations; i++) ga.step();
  return { genome: ga.best.genome, generations, history: ga.history.map((h) => h.best) };
}
function oxCrossover(n: number) {
  return (a: number[], b: number[], rng: { int: (lo: number, hi: number) => number }): number[] => {
    const [s, e] = [rng.int(0, n), rng.int(0, n)].sort((x, y) => x - y);
    const child = new Array(n).fill(-1);
    for (let i = s; i <= e; i++) child[i] = a[i];
    let pos = (e + 1) % n;
    for (const v of b) if (!child.includes(v)) { child[pos] = v; pos = (pos + 1) % n; }
    return child;
  };
}
function swapMutate(rate: number, rng: { next: () => number; int: (lo: number, hi: number) => number }, g: number[]): number[] {
  const c = [...g];
  const swaps = Math.max(1, Math.round(rate * c.length));
  for (let k = 0; k < swaps; k++) {
    if (rng.next() < rate * 4) {
      const i = rng.int(0, c.length), j = rng.int(0, c.length);
      [c[i], c[j]] = [c[j], c[i]];
    }
  }
  return c;
}
function numField(rec: Record<string, string>, key: string, errors: CsvError[],
                  fallback = 0, required = false): number {
  const raw = (rec[key] ?? "").trim();
  if (!raw) { if (required) errors.push({ line: Number(rec.__line ?? 0), message: `missing ${key}` }); return fallback; }
  const v = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(v)) { errors.push({ line: Number(rec.__line ?? 0), message: `${key} is not a number: "${raw}"` }); return fallback; }
  return v;
}

/* ------------------------------------------------- 1. Dynamic pricing */
export interface PricedProduct {
  name: string; currentPrice: number; unitCost: number; baseDemand: number;
  elasticity: number; stock: number; minPrice: number; maxPrice: number;
}
export interface PricingResult {
  prices: number[]; demand: number[]; profit: number; revenue: number;
  baselineProfit: number; baselineRevenue: number; profitGainPercent: number;
  generations: number; history: number[];
}
export function demandAt(p: PricedProduct, price: number): number {
  const ratio = clamp(price, 0.01, 1e9) / Math.max(0.01, p.currentPrice);
  return Math.min(p.stock, p.baseDemand * Math.pow(ratio, -Math.max(0, p.elasticity)));
}
export function pricingProfit(products: PricedProduct[], prices: number[]):
    { profit: number; revenue: number; demand: number[] } {
  let profit = 0, revenue = 0;
  const demand = products.map((p, i) => {
    const price = clamp(prices[i], p.minPrice, p.maxPrice);
    const d = demandAt(p, price);
    profit += d * (price - p.unitCost);
    revenue += d * price;
    return d;
  });
  return { profit, revenue, demand };
}
export function optimizePricing(products: PricedProduct[], opts: OptimizerOptions = {}): PricingResult {
  if (products.length < 1) throw new Error("need at least 1 product");
  const decode = (w: number[]) => products.map((p, i) =>
    p.minPrice + clamp(w[i], 0, 1) * (p.maxPrice - p.minPrice));
  const problem: Problem<number[]> = {
    randomGenome: (rng) => products.map(() => rng.next()),
    fitness: (w) => pricingProfit(products, decode(w)).profit,
    crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
    mutate: (g, rate, rng) => g.map((v) =>
      clamp(v + (rng.next() < rate * 3 ? rng.gaussian() * 0.16 : 0), 0, 1)),
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 120, 240, 0.08);
  const prices = decode(run.genome).map((x) => Math.round(x * 100) / 100);
  const opt = pricingProfit(products, prices);
  const base = pricingProfit(products, products.map((p) => p.currentPrice));
  return { prices, demand: opt.demand, profit: opt.profit, revenue: opt.revenue,
    baselineProfit: base.profit, baselineRevenue: base.revenue,
    profitGainPercent: savingsPercent(base.profit, opt.profit, false),
    generations: run.generations, history: run.history };
}
export function parsePricingCsv(text: string): ParseResult<PricedProduct> {
  const { headers, rows, errors } = parseCsv(text);
  for (const h of ["name", "current_price", "unit_cost", "base_demand", "elasticity"])
    if (!headers.includes(h)) errors.push({ line: 1, message: `missing column: ${h}` });
  if (errors.length && !rows.length) return { data: [], errors };
  const data: PricedProduct[] = [];
  for (const rec of rows) {
    if (!rec.name) { errors.push({ line: Number(rec.__line), message: "missing name" }); continue; }
    const currentPrice = numField(rec, "current_price", errors, 1, true);
    data.push({ name: rec.name, currentPrice,
      unitCost: numField(rec, "unit_cost", errors, 0, true),
      baseDemand: numField(rec, "base_demand", errors, 0, true),
      elasticity: numField(rec, "elasticity", errors, 1, true),
      stock: numField(rec, "stock", errors, 1e9),
      minPrice: numField(rec, "min_price", errors, currentPrice * 0.6),
      maxPrice: numField(rec, "max_price", errors, currentPrice * 1.6) });
  }
  return { data, errors };
}
export function pricingToCsv(products: PricedProduct[], r: PricingResult): string {
  return toCsv(["product", "current_price", "optimal_price", "expected_demand", "unit_cost"],
    products.map((p, i) => [p.name, p.currentPrice, r.prices[i], Math.round(r.demand[i]), p.unitCost]));
}

/* ------------------------------------------------ 2. Warehouse slotting */
export interface Sku { name: string; picksPerDay: number; cube: number; weightKg: number; }
export interface WarehouseConfig { rows: number; cols: number; slotCapacity: number; }
export interface WarehouseResult {
  assignment: number[]; travelPerDay: number; baselineTravelPerDay: number;
  travelSavingPercent: number; slotDistance: number[]; generations: number; history: number[];
}
/** Slot distances (metres from the dock at row 0, col 0), row-major. */
export function slotDistances(cfg: WarehouseConfig): number[] {
  const out: number[] = [];
  for (let r = 0; r < cfg.rows; r++)
    for (let c = 0; c < cfg.cols; c++) out.push(4 + r * 6 + c * 3);
  return out;
}
export function warehouseTravel(skus: Sku[], assignment: number[], cfg: WarehouseConfig): number {
  const dist = slotDistances(cfg);
  let travel = 0;
  assignment.forEach((slot, i) => {
    travel += skus[i].picksPerDay * dist[slot] * 2; // round trip
    travel += Math.max(0, skus[i].weightKg - 15) * dist[slot] * 0.4; // heavy far = slow
    if (skus[i].cube > cfg.slotCapacity) travel += 5000; // does not fit
  });
  return travel;
}
export function optimizeWarehouse(skus: Sku[], cfg: WarehouseConfig,
                                  opts: OptimizerOptions = {}): WarehouseResult {
  const slots = cfg.rows * cfg.cols;
  if (skus.length < 2) throw new Error("need at least 2 SKUs");
  if (skus.length > slots) throw new Error(`need at least ${skus.length} slots, grid has ${slots}`);
  const n = skus.length;
  // Genome: permutation of SKUs; position k = k-th nearest slot.
  const dist = slotDistances(cfg);
  const nearest = [...dist.keys()].sort((a, b) => dist[a] - dist[b]);
  const toAssignment = (perm: number[]) => {
    const a = new Array(n).fill(0);
    perm.forEach((sku, k) => { a[sku] = nearest[k]; });
    return a;
  };
  const problem: Problem<number[]> = {
    randomGenome: (rng) => rng.shuffle([...Array(n).keys()]),
    fitness: (g) => -warehouseTravel(skus, toAssignment(g), cfg),
    crossover: oxCrossover(n),
    mutate: (g, rate, rng) => swapMutate(rate, rng, g),
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 130, 260, 0.05);
  const assignment = toAssignment(run.genome);
  const travel = warehouseTravel(skus, assignment, cfg);
  const baselineAssignment = skus.map((_, i) => i); // current shelf order
  const baseline = warehouseTravel(skus, baselineAssignment, cfg);
  return { assignment, travelPerDay: travel, baselineTravelPerDay: baseline,
    travelSavingPercent: savingsPercent(baseline, travel),
    slotDistance: dist, generations: run.generations, history: run.history };
}
export function parseSkusCsv(text: string): ParseResult<Sku> {
  const { headers, rows, errors } = parseCsv(text);
  for (const h of ["name", "picks_per_day"])
    if (!headers.includes(h)) errors.push({ line: 1, message: `missing column: ${h}` });
  if (errors.length && !rows.length) return { data: [], errors };
  const data: Sku[] = [];
  for (const rec of rows) {
    if (!rec.name) { errors.push({ line: Number(rec.__line), message: "missing name" }); continue; }
    data.push({ name: rec.name,
      picksPerDay: numField(rec, "picks_per_day", errors, 0, true),
      cube: numField(rec, "cube", errors, 1),
      weightKg: numField(rec, "weight_kg", errors, 1) });
  }
  return { data, errors };
}
export function warehouseToCsv(skus: Sku[], r: WarehouseResult, cfg: WarehouseConfig): string {
  return toCsv(["sku", "row", "col", "distance_m", "picks_per_day"],
    skus.map((s, i) => [s.name, Math.floor(r.assignment[i] / cfg.cols) + 1,
      (r.assignment[i] % cfg.cols) + 1, r.slotDistance[r.assignment[i]], s.picksPerDay]));
}

/* ------------------------------------------- 3. Production scheduling */
export interface Job {
  name: string; processingHours: number; dueHour: number;
  weight: number; setupGroup: string;
}
export interface JobScheduleResult {
  sequence: number[]; completion: number[]; weightedTardiness: number;
  makespan: number; setups: number; baselineWeightedTardiness: number;
  baselineMakespan: number; tardinessSavingPercent: number;
  generations: number; history: number[];
}
export const SETUP_HOURS = 0.75;
export function evaluateJobSequence(jobs: Job[], sequence: number[]):
    { completion: number[]; weightedTardiness: number; makespan: number; setups: number } {
  let t = 0, weightedTardiness = 0, setups = 0;
  let prevGroup = "";
  const completion = new Array(jobs.length).fill(0);
  for (const idx of sequence) {
    const job = jobs[idx];
    if (prevGroup && job.setupGroup !== prevGroup) { t += SETUP_HOURS; setups++; }
    t += job.processingHours;
    completion[idx] = t;
    weightedTardiness += job.weight * Math.max(0, t - job.dueHour);
    prevGroup = job.setupGroup;
  }
  return { completion, weightedTardiness, makespan: t, setups };
}
export function optimizeJobSchedule(jobs: Job[], opts: OptimizerOptions = {}): JobScheduleResult {
  if (jobs.length < 2) throw new Error("need at least 2 jobs");
  const n = jobs.length;
  const problem: Problem<number[]> = {
    randomGenome: (rng) => rng.shuffle([...Array(n).keys()]),
    fitness: (g) => {
      const m = evaluateJobSequence(jobs, g);
      return -(m.weightedTardiness * 10 + m.makespan * 2 + m.setups * 3);
    },
    crossover: oxCrossover(n),
    mutate: (g, rate, rng) => swapMutate(rate, rng, g),
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 130, 280, 0.05);
  const opt = evaluateJobSequence(jobs, run.genome);
  const edd = [...jobs.keys()].sort((a, b) => jobs[a].dueHour - jobs[b].dueHour);
  const base = evaluateJobSequence(jobs, edd);
  return { sequence: run.genome, completion: opt.completion,
    weightedTardiness: opt.weightedTardiness, makespan: opt.makespan, setups: opt.setups,
    baselineWeightedTardiness: base.weightedTardiness, baselineMakespan: base.makespan,
    tardinessSavingPercent: savingsPercent(base.weightedTardiness, opt.weightedTardiness),
    generations: run.generations, history: run.history };
}
export function parseJobsCsv(text: string): ParseResult<Job> {
  const { headers, rows, errors } = parseCsv(text);
  for (const h of ["name", "processing_hours", "due_hour"])
    if (!headers.includes(h)) errors.push({ line: 1, message: `missing column: ${h}` });
  if (errors.length && !rows.length) return { data: [], errors };
  const data: Job[] = [];
  for (const rec of rows) {
    if (!rec.name) { errors.push({ line: Number(rec.__line), message: "missing name" }); continue; }
    data.push({ name: rec.name,
      processingHours: numField(rec, "processing_hours", errors, 1, true),
      dueHour: numField(rec, "due_hour", errors, 24, true),
      weight: numField(rec, "weight", errors, 1),
      setupGroup: rec.setup_group || "A" });
  }
  return { data, errors };
}
export function jobScheduleToCsv(jobs: Job[], r: JobScheduleResult): string {
  return toCsv(["sequence", "job", "setup_group", "processing_hours", "due_hour", "completion_hour"],
    r.sequence.map((idx, k) => [k + 1, jobs[idx].name, jobs[idx].setupGroup,
      jobs[idx].processingHours, jobs[idx].dueHour, Math.round(r.completion[idx] * 100) / 100]));
}

/* ------------------------------------------------- dashboard scenarios */
export interface Scenario {
  id: string; name: string; tool: string; createdAt: string;
  baseline: number; optimized: number; savingPercent: number; unit: string;
}
export interface DashboardSummary {
  count: number; totalSavingPercent: number; best?: Scenario;
  byTool: Array<{ tool: string; count: number; avgSavingPercent: number }>;
  monthlyProjection: number;
}
export function summarizeDashboard(scenarios: Scenario[]): DashboardSummary {
  if (!scenarios.length)
    return { count: 0, totalSavingPercent: 0, byTool: [], monthlyProjection: 0 };
  const totalSavingPercent =
    scenarios.reduce((a, s) => a + s.savingPercent, 0) / scenarios.length;
  const best = [...scenarios].sort((a, b) => b.savingPercent - a.savingPercent)[0];
  const tools = new Map<string, number[]>();
  for (const s of scenarios) tools.set(s.tool, [...(tools.get(s.tool) ?? []), s.savingPercent]);
  const byTool = [...tools.entries()].map(([tool, xs]) => ({
    tool, count: xs.length,
    avgSavingPercent: xs.reduce((a, b) => a + b, 0) / xs.length,
  })).sort((a, b) => b.avgSavingPercent - a.avgSavingPercent);
  // Absolute weekly saving where units are money-like; projected monthly.
  const weekly = scenarios.reduce((a, s) => a + (s.savingPercent > 0 ? Math.abs(s.baseline - s.optimized) : 0), 0);
  return { count: scenarios.length, totalSavingPercent, best, byTool,
    monthlyProjection: weekly * 4.33 };
}

/* ---------------------------------------------------- roles and audit */
export type Role = "admin" | "manager" | "viewer";
export type Action = "run" | "export" | "import" | "manage-users" | "view-audit";
const PERMISSIONS: Record<Role, Action[]> = {
  admin: ["run", "export", "import", "manage-users", "view-audit"],
  manager: ["run", "export", "import", "view-audit"],
  viewer: [],
};
export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[role]?.includes(action) ?? false;
}
export interface DemoUser { username: string; role: Role; }
export const DEMO_USERS: DemoUser[] = [
  { username: "admin", role: "admin" },
  { username: "manager", role: "manager" },
  { username: "viewer", role: "viewer" },
];
export interface AuditEntry {
  at: string; user: string; role: Role; action: string; detail: string;
}
export function appendAudit(log: AuditEntry[], entry: AuditEntry, cap = 200): AuditEntry[] {
  return [...log, entry].slice(-cap);
}

/* ------------------------------------------- Excel (.xlsx) and Sheets */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
const xmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const xmlUnesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
function zipStore(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true); local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, f.data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, f.data.length, true); cen.setUint32(24, f.data.length, true);
    cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const centralSize = central.reduce((a, c) => a + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((a, c) => a + c.length, 0));
  let pos = 0;
  for (const c of all) { out.set(c, pos); pos += c.length; }
  return out;
}
/** Build a real .xlsx workbook (stored zip, inline strings) — opens in
 *  Excel / LibreOffice / Google Sheets. */
export function rowsToXlsx(headers: string[], rows: Array<Array<string | number>>): Uint8Array {
  const enc = new TextEncoder();
  const colName = (i: number) => {
    let s = "", n = i + 1;
    while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  };
  const cell = (v: string | number, r: number, c: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? `<c r="${colName(c)}${r}"><v>${v}</v></c>`
      : `<c r="${colName(c)}${r}" t="inlineStr"><is><t>${xmlEsc(String(v))}</t></is></c>`;
  const sheetRows = [headers, ...rows].map((row, r) =>
    `<row r="${r + 1}">${row.map((v, c) => cell(v, r + 1, c)).join("")}</row>`).join("");
  const files = [
    { name: "[Content_Types].xml", data: enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`) },
    { name: "_rels/.rels", data: enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
    { name: "xl/workbook.xml", data: enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Optimised" sheetId="1" r:id="rId1"/></sheets></workbook>`) },
    { name: "xl/_rels/workbook.xml.rels", data: enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`) },
    { name: "xl/worksheets/sheet1.xml", data: enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`) },
  ];
  return zipStore(files);
}
async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const DS = (globalThis as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream;
  if (!DS) throw new Error("DecompressionStream unavailable in this runtime");
  const stream = new Blob([data as BlobPart]).stream()
    .pipeThrough(new DS("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
/** Read the first sheet of an .xlsx file into rows of strings.
 *  Handles stored + deflated entries, shared strings and inline strings. */
export async function xlsxToRows(bytes: Uint8Array): Promise<string[][]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder();
  const entries = new Map<string, Uint8Array>();
  let pos = 0;
  while (pos + 30 <= bytes.length && view.getUint32(pos, true) === 0x04034b50) {
    const method = view.getUint16(pos + 8, true);
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = dec.decode(bytes.slice(pos + 30, pos + 30 + nameLen));
    const start = pos + 30 + nameLen + extraLen;
    const raw = bytes.slice(start, start + compSize);
    entries.set(name, method === 8 ? await inflateRaw(raw) : raw);
    pos = start + compSize;
  }
  const shared: string[] = [];
  const sharedXml = entries.get("xl/sharedStrings.xml");
  if (sharedXml) {
    for (const si of dec.decode(sharedXml).matchAll(/<si>([\s\S]*?)<\/si>/g))
      shared.push([...si[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
        .map((m) => xmlUnesc(m[1])).join(""));
  }
  const sheetName = [...entries.keys()].find((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
  if (!sheetName) throw new Error("no worksheet found in xlsx");
  const xml = dec.decode(entries.get(sheetName)!);
  const rows: string[][] = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of rowMatch[1].matchAll(/<c\s+([^>]*)>([\s\S]*?)<\/c>|<c\s+([^>]*)\/>/g)) {
      const attrs = c[1] ?? c[3] ?? "";
      const inner = c[2] ?? "";
      const ref = /r="([A-Z]+)\d+"/.exec(attrs)?.[1] ?? "";
      let col = 0;
      for (const ch of ref) col = col * 26 + (ch.charCodeAt(0) - 64);
      col = Math.max(0, col - 1);
      const type = /t="([^"]+)"/.exec(attrs)?.[1];
      let value = "";
      if (type === "inlineStr")
        value = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => xmlUnesc(m[1])).join("");
      else {
        const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "";
        value = type === "s" ? (shared[Number(v)] ?? "") : xmlUnesc(v);
      }
      while (cells.length < col) cells.push("");
      cells[col] = value;
    }
    rows.push(cells);
  }
  return rows;
}
export function rowsToCsv(rows: string[][]): string {
  if (!rows.length) return "";
  return toCsv(rows[0], rows.slice(1));
}
/** Convert a Google Sheets share/edit URL into its CSV export URL.
 *  The sheet must be shared as "anyone with the link can view". */
export function googleSheetsCsvUrl(url: string): string {
  const id = /docs\.google\.com\/spreadsheets\/d\/([\w-]+)/.exec(url)?.[1];
  if (!id) throw new Error("not a Google Sheets URL");
  const gid = /[#?&]gid=(\d+)/.exec(url)?.[1] ?? "0";
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;
}

/* ------------------------------------------------------- sample data */
export const SAMPLE_PRICING: PricedProduct[] = [
  { name: "Premium Tea", currentPrice: 42, unitCost: 18, baseDemand: 900, elasticity: 1.4, stock: 1400, minPrice: 30, maxPrice: 62 },
  { name: "Classic Tea", currentPrice: 26, unitCost: 13, baseDemand: 1400, elasticity: 1.9, stock: 2200, minPrice: 18, maxPrice: 38 },
  { name: "Herbal Mix", currentPrice: 38, unitCost: 15, baseDemand: 650, elasticity: 1.1, stock: 900, minPrice: 27, maxPrice: 56 },
  { name: "Green Tea", currentPrice: 31, unitCost: 16, baseDemand: 800, elasticity: 1.6, stock: 1200, minPrice: 22, maxPrice: 45 },
  { name: "Saffron Blend", currentPrice: 95, unitCost: 41, baseDemand: 320, elasticity: 0.8, stock: 420, minPrice: 68, maxPrice: 140 },
  { name: "Gift Box", currentPrice: 68, unitCost: 30, baseDemand: 410, elasticity: 1.2, stock: 600, minPrice: 48, maxPrice: 99 },
  { name: "Economy Pack", currentPrice: 15, unitCost: 9, baseDemand: 1800, elasticity: 2.3, stock: 3000, minPrice: 11, maxPrice: 22 },
  { name: "Fruit Infusion", currentPrice: 29, unitCost: 14, baseDemand: 540, elasticity: 1.5, stock: 800, minPrice: 20, maxPrice: 43 },
];
export const SAMPLE_SKUS: Sku[] = [
  "Black Tea 500g", "Green Tea", "Sugar Cubes", "Honey Jar", "Saffron 1g",
  "Herbal Mix", "Gift Box", "Economy Pack", "Fruit Infusion", "Cardamom",
  "Cinnamon Sticks", "Rose Petals", "Chamomile", "Mint Leaves", "Ginger Tea",
  "Premium Tin", "Tea Bags 100", "Loose Leaf Kilo", "Sampler Set", "Winter Blend",
  "Summer Blend", "Decaf Tea", "White Tea", "Oolong",
].map((name, i) => ({
  name,
  picksPerDay: [180, 42, 150, 66, 12, 88, 35, 210, 54, 28, 22, 16, 31, 47, 39, 18, 165, 73, 26, 44, 38, 29, 14, 33][i],
  cube: 1 + (i % 4), weightKg: [6, 4, 18, 9, 1, 5, 7, 12, 5, 3, 2, 1, 3, 2, 4, 8, 10, 16, 4, 6, 6, 4, 3, 4][i],
}));
export const SAMPLE_WAREHOUSE: WarehouseConfig = { rows: 4, cols: 6, slotCapacity: 6 };
export const SAMPLE_JOBS: Job[] = [
  { name: "Order A-101", processingHours: 3.5, dueHour: 12, weight: 5, setupGroup: "tea" },
  { name: "Order B-204", processingHours: 2, dueHour: 8, weight: 3, setupGroup: "herbal" },
  { name: "Order C-317", processingHours: 5, dueHour: 20, weight: 8, setupGroup: "tea" },
  { name: "Order D-118", processingHours: 1.5, dueHour: 6, weight: 2, setupGroup: "gift" },
  { name: "Order E-422", processingHours: 4, dueHour: 16, weight: 6, setupGroup: "herbal" },
  { name: "Order F-209", processingHours: 2.5, dueHour: 10, weight: 4, setupGroup: "tea" },
  { name: "Order G-530", processingHours: 6, dueHour: 30, weight: 9, setupGroup: "gift" },
  { name: "Order H-141", processingHours: 1, dueHour: 5, weight: 1, setupGroup: "herbal" },
  { name: "Order I-266", processingHours: 3, dueHour: 14, weight: 5, setupGroup: "gift" },
  { name: "Order J-388", processingHours: 4.5, dueHour: 24, weight: 7, setupGroup: "tea" },
  { name: "Order K-155", processingHours: 2, dueHour: 9, weight: 3, setupGroup: "herbal" },
  { name: "Order L-471", processingHours: 5.5, dueHour: 34, weight: 10, setupGroup: "gift" },
];
export const COMPANY_SAMPLE_CSVS: Record<"pricing" | "warehouse" | "jobs", string> = {
  pricing: toCsv(["name", "current_price", "unit_cost", "base_demand", "elasticity", "stock", "min_price", "max_price"],
    SAMPLE_PRICING.map((p) => [p.name, p.currentPrice, p.unitCost, p.baseDemand, p.elasticity, p.stock, p.minPrice, p.maxPrice])),
  warehouse: toCsv(["name", "picks_per_day", "cube", "weight_kg"],
    SAMPLE_SKUS.map((s) => [s.name, s.picksPerDay, s.cube, s.weightKg])),
  jobs: toCsv(["name", "processing_hours", "due_hour", "weight", "setup_group"],
    SAMPLE_JOBS.map((j) => [j.name, j.processingHours, j.dueHour, j.weight, j.setupGroup])),
};
