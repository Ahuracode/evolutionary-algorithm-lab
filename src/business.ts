import { GeneticAlgorithm, defaultConfig, type Problem } from "./ga.js";
import { Rng } from "./rng.js";

/**
 * Business optimisation suite (v4) — company-useful tools built on the
 * same seeded GA engine as the lab worlds:
 *   1. workforce shift scheduling (cost + fairness + hard constraints)
 *   2. delivery route optimisation (capacity, time windows, fleet size)
 *   3. marketing budget allocation (diminishing-returns response curves)
 *   4. inventory / production planning (margin-aware capacity allocation)
 * Every optimiser is seeded and reproducible, compares itself against a
 * naive baseline a company might use today, and reports the saving.
 * CSV import (with line-level validation errors) and CSV / printable
 * report export are included so a company can run it on its own data.
 */

export interface CsvError { line: number; message: string; }
export interface ParseResult<T> { data: T[]; errors: CsvError[]; }
export interface OptimizerOptions {
  seed?: number; populationSize?: number; generations?: number; mutationRate?: number;
}
export interface Savings { baseline: number; optimized: number; percent: number; }

/** Percent improvement; positive = better. `lowerIsBetter` for cost/time. */
export function savingsPercent(baseline: number, optimized: number, lowerIsBetter = true): number {
  if (baseline === 0) return 0;
  const diff = lowerIsBetter ? baseline - optimized : optimized - baseline;
  return (diff / Math.abs(baseline)) * 100;
}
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
  return { genome: ga.best.genome, fitness: ga.best.fitness, generations,
    history: ga.history.map((h) => h.best) };
}
const std = (xs: number[]): number => {
  if (!xs.length) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------------------------ CSV */
/** Minimal RFC-4180-style CSV parser: quotes, escaped quotes, BOM,
 *  comma or semicolon delimiter (auto-detected from the header line). */
export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[]; errors: CsvError[] } {
  const errors: CsvError[] = [];
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) return { headers: [], rows: [], errors: [{ line: 1, message: "empty file" }] };
  const firstLine = clean.split(/\r?\n/, 1)[0];
  const delim = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ";" : ",";
  const table: string[][] = [];
  let row: string[] = [], field = "", inQuotes = false, line = 1, rowLine = 1;
  const rowLines: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else { field += ch; if (ch === "\n") line++; }
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field.trim()); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field.trim()); field = "";
      if (row.some((c) => c !== "")) { table.push(row); rowLines.push(rowLine); }
      row = []; line++; rowLine = line;
    } else field += ch;
  }
  row.push(field.trim());
  if (row.some((c) => c !== "")) { table.push(row); rowLines.push(rowLine); }
  if (inQuotes) errors.push({ line, message: "unterminated quoted field" });
  if (!table.length) return { headers: [], rows: [], errors };
  const headers = table[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const rows: Record<string, string>[] = [];
  table.slice(1).forEach((cells, i) => {
    if (cells.length !== headers.length) {
      errors.push({ line: rowLines[i + 1], message: `expected ${headers.length} columns, got ${cells.length}` });
      return;
    }
    const rec: Record<string, string> = { __line: String(rowLines[i + 1]) };
    headers.forEach((h, j) => { rec[h] = cells[j]; });
    rows.push(rec);
  });
  return { headers, rows, errors };
}
function num(rec: Record<string, string>, key: string, errors: CsvError[],
             opts: { min?: number; required?: boolean; fallback?: number } = {}): number {
  const raw = (rec[key] ?? "").trim();
  const line = Number(rec.__line ?? 0);
  if (raw === "") {
    if (opts.required) errors.push({ line, message: `missing ${key}` });
    return opts.fallback ?? 0;
  }
  const v = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(v)) { errors.push({ line, message: `${key} is not a number: "${raw}"` }); return opts.fallback ?? 0; }
  if (opts.min !== undefined && v < opts.min) errors.push({ line, message: `${key} must be >= ${opts.min}, got ${v}` });
  return v;
}
function requireHeaders(headers: string[], needed: string[], errors: CsvError[]): boolean {
  const missing = needed.filter((h) => !headers.includes(h));
  if (missing.length) errors.push({ line: 1, message: `missing column(s): ${missing.join(", ")}` });
  return missing.length === 0;
}
export function toCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n") + "\n";
}

/* ------------------------------------------------- 1. Shift scheduling */
export interface Employee {
  name: string; hourlyCost: number; maxShifts: number;
  skill: "senior" | "junior"; unavailableDays: number[]; // 0=Mon … 6=Sun
}
export interface ScheduleDemand { morning: number; evening: number; night: number; weekendScale?: number; }
export interface Slot { day: number; shift: 0 | 1 | 2; needed: number; }
export interface ScheduleMetrics {
  cost: number; violations: number; fairnessStd: number; nightStd: number;
  shiftsPerEmployee: number[]; uncoveredSeniorSlots: number;
}
export interface ScheduleResult {
  assignment: number[]; slots: Slot[]; metrics: ScheduleMetrics;
  baseline: ScheduleMetrics; baselineAssignment: number[];
  costSavingPercent: number; generations: number; history: number[];
}
export const SHIFT_HOURS = 8;
export const DEFAULT_DEMAND: ScheduleDemand = { morning: 3, evening: 3, night: 2, weekendScale: 0.65 };

export function buildSlots(demand: ScheduleDemand = DEFAULT_DEMAND): Slot[] {
  const slots: Slot[] = [];
  for (let day = 0; day < 7; day++) {
    const scale = day >= 5 ? (demand.weekendScale ?? 1) : 1;
    ([demand.morning, demand.evening, demand.night] as const).forEach((n, shift) => {
      slots.push({ day, shift: shift as 0 | 1 | 2, needed: Math.max(1, Math.round(n * scale)) });
    });
  }
  return slots;
}
/** Flat list of (slotIndex) per assignment gene. */
export function slotGenes(slots: Slot[]): number[] {
  const genes: number[] = [];
  slots.forEach((s, i) => { for (let k = 0; k < s.needed; k++) genes.push(i); });
  return genes;
}
export function evaluateSchedule(employees: Employee[], slots: Slot[], assignment: number[]): ScheduleMetrics {
  const genes = slotGenes(slots);
  const shiftsPerEmployee = employees.map(() => 0);
  const nights = employees.map(() => 0);
  const perDay = employees.map(() => new Array(7).fill(0));
  let cost = 0, violations = 0;
  const seniorInSlot = slots.map(() => false);
  assignment.forEach((empIdx, g) => {
    const emp = employees[empIdx], slot = slots[genes[g]];
    if (!emp || !slot) { violations++; return; }
    cost += emp.hourlyCost * SHIFT_HOURS * (slot.shift === 2 ? 1.25 : 1);
    shiftsPerEmployee[empIdx]++;
    perDay[empIdx][slot.day]++;
    if (slot.shift === 2) nights[empIdx]++;
    if (emp.skill === "senior") seniorInSlot[genes[g]] = true;
    if (emp.unavailableDays.includes(slot.day)) violations++;
  });
  employees.forEach((emp, i) => {
    if (shiftsPerEmployee[i] > emp.maxShifts) violations += shiftsPerEmployee[i] - emp.maxShifts;
    perDay[i].forEach((n) => { if (n > 1) violations += n - 1; });
  });
  const uncoveredSeniorSlots = seniorInSlot.filter((s) => !s).length;
  violations += uncoveredSeniorSlots;
  return { cost, violations, fairnessStd: std(shiftsPerEmployee), nightStd: std(nights),
    shiftsPerEmployee, uncoveredSeniorSlots };
}
function scheduleFitness(employees: Employee[], slots: Slot[], assignment: number[]): number {
  const m = evaluateSchedule(employees, slots, repairSchedule(employees, slots, assignment));
  return -(m.cost + m.violations * 1600 + m.fairnessStd * 160 + m.nightStd * 60);
}
/** Deterministic repair: fix unavailable / double-shift / over-max /
 *  duplicate-in-slot genes and uncovered senior slots by swapping in the
 *  cheapest feasible employee. Applied inside fitness and to the final
 *  roster, so the reported schedule is constraint-feasible whenever the
 *  instance allows it. */
export function repairSchedule(employees: Employee[], slots: Slot[], input: number[]): number[] {
  const genes = slotGenes(slots);
  const a = [...input];
  const total = employees.map(() => 0);
  const perDay = employees.map(() => new Array(7).fill(0));
  a.forEach((e, g) => { total[e]++; perDay[e][slots[genes[g]].day]++; });
  const order = [...employees.keys()].sort((x, y) => employees[x].hourlyCost - employees[y].hourlyCost);
  const slotMembers = slots.map((_, si) => genes.map((s, g) => (s === si ? g : -1)).filter((g) => g >= 0));
  const setGene = (g: number, e: number) => {
    const day = slots[genes[g]].day;
    total[a[g]]--; perDay[a[g]][day]--;
    a[g] = e; total[e]++; perDay[e][day]++;
  };
  const feasible = (e: number, g: number) => {
    const slot = slots[genes[g]];
    return !employees[e].unavailableDays.includes(slot.day) &&
      perDay[e][slot.day] === 0 && total[e] < employees[e].maxShifts &&
      !slotMembers[genes[g]].some((gg) => gg !== g && a[gg] === e);
  };
  const cheapestFeasible = (g: number, seniorOnly = false): number => {
    for (const e of order) {
      if (seniorOnly && employees[e].skill !== "senior") continue;
      if (feasible(e, g)) return e;
    }
    return -1;
  };
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let g = 0; g < a.length; g++) {
      const e = a[g], slot = slots[genes[g]];
      const bad = employees[e].unavailableDays.includes(slot.day) ||
        perDay[e][slot.day] > 1 || total[e] > employees[e].maxShifts ||
        slotMembers[genes[g]].some((gg) => gg < g && a[gg] === e);
      if (bad) { const r = cheapestFeasible(g); if (r >= 0) { setGene(g, r); changed = true; } }
    }
    slots.forEach((_, si) => {
      const idxs = slotMembers[si];
      if (idxs.some((g) => employees[a[g]].skill === "senior")) return;
      for (const g of idxs) {
        const r = cheapestFeasible(g, true);
        if (r >= 0) { setGene(g, r); changed = true; return; }
      }
    });
    if (!changed) break;
  }
  return a;
}
/** Naive baseline: first feasible employee in list order (a manual roster
 *  that respects constraints but ignores cost and fairness). */
export function naiveSchedule(employees: Employee[], slots: Slot[]): number[] {
  const genes = slotGenes(slots);
  const a = new Array(genes.length).fill(0);
  const total = employees.map(() => 0);
  const perDay = employees.map(() => new Array(7).fill(0));
  genes.forEach((si, g) => {
    const slot = slots[si];
    const isLastOfSlot = g === genes.length - 1 || genes[g + 1] !== si;
    const slotHasSenior = genes.some((s, gg) => s === si && gg < g && employees[a[gg]].skill === "senior");
    const feasibleIdx = employees.map((e, i) => i).filter((i) =>
      !employees[i].unavailableDays.includes(slot.day) && perDay[i][slot.day] === 0 &&
      total[i] < employees[i].maxShifts);
    const needSenior = isLastOfSlot && !slotHasSenior;
    const pick = feasibleIdx.find((i) => needSenior
      ? employees[i].skill === "senior"
      : employees[i].skill === "junior") ?? feasibleIdx[0] ?? -1;
    const chosen = pick >= 0 ? pick : g % employees.length;
    a[g] = chosen; total[chosen]++; perDay[chosen][slot.day]++;
  });
  return a;
}
export function optimizeSchedule(employees: Employee[], demand: ScheduleDemand = DEFAULT_DEMAND,
                                 opts: OptimizerOptions = {}): ScheduleResult {
  if (employees.length < 2) throw new Error("need at least 2 employees");
  const slots = buildSlots(demand);
  const genes = slotGenes(slots);
  const cheap = [...employees.keys()].sort((a, b) => employees[a].hourlyCost - employees[b].hourlyCost);
  const problem: Problem<number[]> = {
    randomGenome: (rng) => genes.map((si) => {
      const slot = slots[si];
      const pool = rng.next() < 0.65 ? cheap.slice(0, Math.ceil(employees.length * 0.6)) : cheap;
      const ok = pool.filter((i) => !employees[i].unavailableDays.includes(slot.day));
      return rng.pick(ok.length ? ok : pool);
    }),
    fitness: (g) => scheduleFitness(employees, slots, g),
    crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
    mutate: (g, rate, rng) => g.map((v, i) => {
      if (rng.next() >= rate) return v;
      const slot = slots[genes[i]];
      const ok = cheap.filter((e) => !employees[e].unavailableDays.includes(slot.day));
      return rng.pick(ok.length ? ok : cheap);
    }),
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 130, 320, 0.07);
  const baselineAssignment = repairSchedule(employees, slots, naiveSchedule(employees, slots));
  const repaired = repairSchedule(employees, slots, run.genome);
  const metrics = evaluateSchedule(employees, slots, repaired);
  const baseline = evaluateSchedule(employees, slots, baselineAssignment);
  return { assignment: repaired, slots, metrics, baseline, baselineAssignment,
    costSavingPercent: savingsPercent(baseline.cost, metrics.cost),
    generations: run.generations, history: run.history };
}
export function parseEmployeesCsv(text: string): ParseResult<Employee> {
  const { headers, rows, errors } = parseCsv(text);
  if (!requireHeaders(headers, ["name", "hourly_cost"], errors)) return { data: [], errors };
  const data: Employee[] = [];
  for (const rec of rows) {
    const line = Number(rec.__line);
    if (!rec.name) { errors.push({ line, message: "missing name" }); continue; }
    const skillRaw = (rec.skill ?? "junior").toLowerCase();
    if (skillRaw !== "senior" && skillRaw !== "junior")
      errors.push({ line, message: `skill must be senior|junior, got "${rec.skill}"` });
    const unavailableDays: number[] = [];
    for (const part of (rec.unavailable_days ?? "").split(/[| ]+/).filter(Boolean)) {
      const d = Number(part);
      if (!Number.isInteger(d) || d < 0 || d > 6)
        errors.push({ line, message: `unavailable_days must be day numbers 0-6 separated by |, got "${part}"` });
      else unavailableDays.push(d);
    }
    data.push({ name: rec.name,
      hourlyCost: num(rec, "hourly_cost", errors, { min: 0, required: true }),
      maxShifts: Math.round(num(rec, "max_shifts", errors, { min: 1, fallback: 5 })),
      skill: skillRaw === "senior" ? "senior" : "junior", unavailableDays });
  }
  return { data, errors };
}
export function scheduleToCsv(employees: Employee[], result: ScheduleResult): string {
  const genes = slotGenes(result.slots);
  const shiftNames = ["morning", "evening", "night"];
  return toCsv(["day", "shift", "employee", "skill", "hourly_cost"],
    result.assignment.map((emp, g) => {
      const slot = result.slots[genes[g]];
      return [slot.day, shiftNames[slot.shift], employees[emp].name,
        employees[emp].skill, employees[emp].hourlyCost];
    }));
}

/* ---------------------------------------------------- 2. Delivery routes */
export interface Stop {
  name: string; x: number; y: number; demand: number;
  windowStart: number; windowEnd: number; // hours, e.g. 9.5 = 09:30
}
export interface FleetConfig {
  vehicles: number; capacity: number; speedKmh?: number;
  depot?: { x: number; y: number }; startHour?: number; serviceMinutes?: number;
}
export interface RouteMetrics {
  distanceKm: number; durationMinutes: number; lateMinutes: number;
  routes: number[][]; loads: number[]; unserved: number;
}
export interface DeliveryResult {
  order: number[]; metrics: RouteMetrics; baseline: RouteMetrics;
  distanceSavingPercent: number; timeSavingPercent: number;
  generations: number; history: number[];
}
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** Split a giant tour into capacity-feasible routes (in tour order). */
export function splitRoutes(stops: Stop[], order: number[], capacity: number): number[][] {
  const routes: number[][] = [];
  let current: number[] = [], load = 0;
  for (const idx of order) {
    if (current.length && load + stops[idx].demand > capacity) {
      routes.push(current); current = []; load = 0;
    }
    current.push(idx); load += stops[idx].demand;
  }
  if (current.length) routes.push(current);
  return routes;
}
function routeDistance(stops: Stop[], route: number[], depot: { x: number; y: number }): number {
  let d = 0, prev = depot;
  for (const i of route) { d += dist(prev, stops[i]); prev = stops[i]; }
  return d + dist(prev, depot);
}
/** 2-opt polish of a single route (keeps the depot fixed at both ends). */
export function twoOpt(stops: Stop[], route: number[], depot: { x: number; y: number }): number[] {
  const best = [...route];
  let improved = true, guard = 0;
  while (improved && guard++ < 40) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const cand = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)];
        if (routeDistance(stops, cand, depot) < routeDistance(stops, best, depot) - 1e-9) {
          best.splice(0, best.length, ...cand); improved = true;
        }
      }
    }
  }
  return best;
}
export function evaluateDelivery(stops: Stop[], order: number[], fleet: FleetConfig,
                                 polish = false): RouteMetrics {
  const depot = fleet.depot ?? { x: 0, y: 0 };
  const speed = fleet.speedKmh ?? 35;
  const start = fleet.startHour ?? 8;
  const service = fleet.serviceMinutes ?? 10;
  let routes = splitRoutes(stops, order, fleet.capacity);
  if (polish) routes = routes.map((r) => twoOpt(stops, r, depot));
  let distanceKm = 0, durationMinutes = 0, lateMinutes = 0;
  const loads = routes.map((r) => r.reduce((a, i) => a + stops[i].demand, 0));
  for (const route of routes) {
    let t = start, prev = depot;
    for (const i of route) {
      const leg = dist(prev, stops[i]);
      distanceKm += leg; t += leg / speed;
      if (t < stops[i].windowStart) t = stops[i].windowStart; // wait
      if (t > stops[i].windowEnd) lateMinutes += (t - stops[i].windowEnd) * 60;
      t += service / 60; prev = stops[i];
    }
    const back = dist(prev, depot);
    distanceKm += back; t += back / speed;
    durationMinutes += (t - start) * 60;
  }
  const unserved = Math.max(0, routes.length - fleet.vehicles);
  return { distanceKm, durationMinutes, lateMinutes, routes, loads, unserved };
}
function deliveryFitness(stops: Stop[], fleet: FleetConfig, order: number[]): number {
  const m = evaluateDelivery(stops, order, fleet, true);
  return -(m.distanceKm * 2 + m.durationMinutes * 0.4 + m.lateMinutes * 3 +
    m.routes.length * 25 + m.unserved * 600);
}
export function optimizeDelivery(stops: Stop[], fleet: FleetConfig,
                                 opts: OptimizerOptions = {}): DeliveryResult {
  if (stops.length < 2) throw new Error("need at least 2 stops");
  const n = stops.length;
  const problem: Problem<number[]> = {
    randomGenome: (rng) => rng.shuffle([...Array(n).keys()]),
    fitness: (g) => deliveryFitness(stops, fleet, g),
    crossover: (a, b, rng) => { // order crossover (OX)
      const [s, e] = [rng.int(0, n), rng.int(0, n)].sort((x, y) => x - y);
      const child = new Array(n).fill(-1);
      for (let i = s; i <= e; i++) child[i] = a[i];
      let pos = (e + 1) % n;
      for (const v of b) if (!child.includes(v)) { child[pos] = v; pos = (pos + 1) % n; }
      return child;
    },
    mutate: (g, rate, rng) => {
      const c = [...g];
      const swaps = Math.max(1, Math.round(rate * n));
      for (let k = 0; k < swaps; k++) {
        if (rng.next() < rate * 4) {
          const i = rng.int(0, n), j = rng.int(0, n);
          [c[i], c[j]] = [c[j], c[i]];
        }
      }
      return c;
    },
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 130, 240, 0.05);
  const metrics = evaluateDelivery(stops, run.genome, fleet, true);
  const baseline = evaluateDelivery(stops, [...Array(n).keys()], fleet, false);
  return { order: run.genome, metrics, baseline,
    distanceSavingPercent: savingsPercent(baseline.distanceKm, metrics.distanceKm),
    timeSavingPercent: savingsPercent(baseline.durationMinutes, metrics.durationMinutes),
    generations: run.generations, history: run.history };
}
function parseHour(raw: string, line: number, key: string, errors: CsvError[], fallback: number): number {
  const s = (raw ?? "").trim();
  if (!s) return fallback;
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) return Number(m[1]) + Number(m[2]) / 60;
  const v = Number(s);
  if (!Number.isFinite(v)) { errors.push({ line, message: `${key} must be HH:MM or decimal hours, got "${s}"` }); return fallback; }
  return v;
}
export function parseStopsCsv(text: string): ParseResult<Stop> {
  const { headers, rows, errors } = parseCsv(text);
  if (!requireHeaders(headers, ["name", "x", "y"], errors)) return { data: [], errors };
  const data: Stop[] = [];
  for (const rec of rows) {
    const line = Number(rec.__line);
    if (!rec.name) { errors.push({ line, message: "missing name" }); continue; }
    const windowStart = parseHour(rec.window_start, line, "window_start", errors, 8);
    const windowEnd = parseHour(rec.window_end, line, "window_end", errors, 18);
    if (windowEnd < windowStart) errors.push({ line, message: "window_end is before window_start" });
    data.push({ name: rec.name,
      x: num(rec, "x", errors, { required: true }), y: num(rec, "y", errors, { required: true }),
      demand: num(rec, "demand", errors, { min: 0, fallback: 1 }),
      windowStart, windowEnd });
  }
  return { data, errors };
}
export function deliveryToCsv(stops: Stop[], result: DeliveryResult): string {
  const rows: Array<Array<string | number>> = [];
  result.metrics.routes.forEach((route, v) => {
    route.forEach((stopIdx, seq) => rows.push([v + 1, seq + 1, stops[stopIdx].name,
      stops[stopIdx].x, stops[stopIdx].y, stops[stopIdx].demand]));
  });
  return toCsv(["vehicle", "sequence", "stop", "x", "y", "demand"], rows);
}

/* ---------------------------------------------- 3. Marketing budget */
export interface Channel {
  name: string; maxRevenue: number; scale: number; // revenue = maxRevenue*(1-exp(-spend/scale))
  minSpend: number; maxSpend: number;
}
export interface MarketingResult {
  allocation: number[]; revenue: number; roi: number;
  baselineAllocation: number[]; baselineRevenue: number; baselineRoi: number;
  revenueGainPercent: number; generations: number; history: number[];
}
export function channelRevenue(ch: Channel, spend: number): number {
  return ch.maxRevenue * (1 - Math.exp(-Math.max(0, spend) / Math.max(1, ch.scale)));
}
/** Repair weights into a feasible allocation: clamp to [min,max], then
 *  redistribute the remainder proportionally until the budget is exact. */
export function repairAllocation(channels: Channel[], weights: number[], budget: number): number[] {
  const alloc = channels.map((ch, i) => clamp(weights[i] ?? 0, ch.minSpend, ch.maxSpend));
  for (let iter = 0; iter < 60; iter++) {
    const diff = budget - alloc.reduce((a, b) => a + b, 0);
    if (Math.abs(diff) < 0.01) break;
    const room = channels.map((ch, i) => diff > 0 ? ch.maxSpend - alloc[i] : alloc[i] - ch.minSpend);
    const totalRoom = room.reduce((a, b) => a + Math.max(0, b), 0);
    if (totalRoom <= 0) break;
    channels.forEach((_, i) => {
      const share = (Math.max(0, room[i]) / totalRoom) * diff;
      alloc[i] = clamp(alloc[i] + share, channels[i].minSpend, channels[i].maxSpend);
    });
  }
  return alloc;
}
export function optimizeMarketing(channels: Channel[], budget: number,
                                  opts: OptimizerOptions = {}): MarketingResult {
  if (channels.length < 2) throw new Error("need at least 2 channels");
  if (budget <= 0) throw new Error("budget must be positive");
  const revenueOf = (alloc: number[]) =>
    channels.reduce((a, ch, i) => a + channelRevenue(ch, alloc[i]), 0);
  const problem: Problem<number[]> = {
    randomGenome: (rng) => channels.map(() => rng.next()),
    fitness: (w) => revenueOf(repairAllocation(channels,
      w.map((x) => x * budget), budget)),
    crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
    mutate: (g, rate, rng) => g.map((v) =>
      clamp(v + (rng.next() < rate * 3 ? rng.gaussian() * 0.18 : 0), 0, 1)),
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 120, 220, 0.08);
  const allocation = repairAllocation(channels, run.genome.map((x) => x * budget), budget);
  const baselineAllocation = repairAllocation(channels,
    channels.map(() => budget / channels.length), budget);
  const revenue = revenueOf(allocation), baselineRevenue = revenueOf(baselineAllocation);
  return { allocation, revenue, roi: (revenue - budget) / budget,
    baselineAllocation, baselineRevenue, baselineRoi: (baselineRevenue - budget) / budget,
    revenueGainPercent: savingsPercent(baselineRevenue, revenue, false),
    generations: run.generations, history: run.history };
}
export function parseChannelsCsv(text: string): ParseResult<Channel> {
  const { headers, rows, errors } = parseCsv(text);
  if (!requireHeaders(headers, ["name", "max_revenue", "scale"], errors)) return { data: [], errors };
  const data: Channel[] = [];
  for (const rec of rows) {
    const line = Number(rec.__line);
    if (!rec.name) { errors.push({ line, message: "missing name" }); continue; }
    const minSpend = num(rec, "min_spend", errors, { min: 0, fallback: 0 });
    const maxSpend = num(rec, "max_spend", errors, { min: 0, fallback: Number.MAX_SAFE_INTEGER });
    if (maxSpend < minSpend) errors.push({ line, message: "max_spend is below min_spend" });
    data.push({ name: rec.name,
      maxRevenue: num(rec, "max_revenue", errors, { min: 0, required: true }),
      scale: num(rec, "scale", errors, { min: 1, required: true }),
      minSpend, maxSpend });
  }
  return { data, errors };
}
export function marketingToCsv(channels: Channel[], result: MarketingResult): string {
  return toCsv(["channel", "spend", "expected_revenue", "baseline_spend", "baseline_revenue"],
    channels.map((ch, i) => [ch.name, Math.round(result.allocation[i]),
      Math.round(channelRevenue(ch, result.allocation[i])),
      Math.round(result.baselineAllocation[i]),
      Math.round(channelRevenue(ch, result.baselineAllocation[i]))]));
}

/* ------------------------------------- 4. Inventory / production plan */
export interface Product {
  name: string; demand: number; initialStock: number; price: number;
  unitCost: number; holdingCost: number; stockoutCost: number;
}
export interface ProductionResult {
  production: number[]; profit: number; serviceLevel: number;
  baselineProduction: number[]; baselineProfit: number; baselineServiceLevel: number;
  profitGainPercent: number; generations: number; history: number[];
}
export function productionProfit(products: Product[], production: number[]): { profit: number; serviceLevel: number } {
  let profit = 0, served = 0, wanted = 0;
  products.forEach((p, i) => {
    const available = p.initialStock + Math.max(0, production[i]);
    const sold = Math.min(available, p.demand);
    const leftover = Math.max(0, available - p.demand);
    const shortage = Math.max(0, p.demand - available);
    profit += sold * p.price - Math.max(0, production[i]) * p.unitCost -
      leftover * p.holdingCost - shortage * p.stockoutCost;
    served += sold; wanted += p.demand;
  });
  return { profit, serviceLevel: wanted ? served / wanted : 1 };
}
export function optimizeProduction(products: Product[], capacity: number,
                                   opts: OptimizerOptions = {}): ProductionResult {
  if (products.length < 2) throw new Error("need at least 2 products");
  if (capacity <= 0) throw new Error("capacity must be positive");
  const caps = products.map((p) => Math.max(0, p.demand * 1.15 - p.initialStock));
  const decode = (w: number[]): number[] => {
    const raw = w.map((x, i) => clamp(x, 0, 1) * caps[i]);
    const total = raw.reduce((a, b) => a + b, 0);
    return total > capacity ? raw.map((x) => (x / total) * capacity) : raw;
  };
  const problem: Problem<number[]> = {
    randomGenome: (rng) => products.map(() => rng.next()),
    fitness: (w) => productionProfit(products, decode(w)).profit,
    crossover: (a, b, rng) => a.map((v, i) => (rng.next() < 0.5 ? v : b[i])),
    mutate: (g, rate, rng) => g.map((v) =>
      clamp(v + (rng.next() < rate * 3 ? rng.gaussian() * 0.2 : 0), 0, 1)),
    clone: (g) => [...g],
  };
  const run = runGa(problem, opts, 120, 220, 0.08);
  const production = decode(run.genome).map((x) => Math.round(x));
  // Naive baseline: split capacity in proportion to demand, ignoring margin.
  const totalDemand = products.reduce((a, p) => a + Math.max(0, p.demand - p.initialStock), 0) || 1;
  const baselineProduction = products.map((p, i) =>
    Math.round(Math.min(caps[i], capacity * Math.max(0, p.demand - p.initialStock) / totalDemand)));
  const opt = productionProfit(products, production);
  const base = productionProfit(products, baselineProduction);
  return { production, profit: opt.profit, serviceLevel: opt.serviceLevel,
    baselineProduction, baselineProfit: base.profit, baselineServiceLevel: base.serviceLevel,
    profitGainPercent: savingsPercent(base.profit, opt.profit, false),
    generations: run.generations, history: run.history };
}
export function parseProductsCsv(text: string): ParseResult<Product> {
  const { headers, rows, errors } = parseCsv(text);
  if (!requireHeaders(headers, ["name", "demand", "price", "unit_cost"], errors)) return { data: [], errors };
  const data: Product[] = [];
  for (const rec of rows) {
    if (!rec.name) { errors.push({ line: Number(rec.__line), message: "missing name" }); continue; }
    data.push({ name: rec.name,
      demand: num(rec, "demand", errors, { min: 0, required: true }),
      initialStock: num(rec, "initial_stock", errors, { min: 0, fallback: 0 }),
      price: num(rec, "price", errors, { min: 0, required: true }),
      unitCost: num(rec, "unit_cost", errors, { min: 0, required: true }),
      holdingCost: num(rec, "holding_cost", errors, { min: 0, fallback: 0 }),
      stockoutCost: num(rec, "stockout_cost", errors, { min: 0, fallback: 0 }) });
  }
  return { data, errors };
}
export function productionToCsv(products: Product[], result: ProductionResult): string {
  return toCsv(["product", "demand", "initial_stock", "produce", "baseline_produce"],
    products.map((p, i) => [p.name, p.demand, p.initialStock,
      result.production[i], result.baselineProduction[i]]));
}

/* ------------------------------------------------------- sample data */
export const SAMPLE_EMPLOYEES: Employee[] = [
  { name: "Sara", hourlyCost: 34, maxShifts: 6, skill: "senior", unavailableDays: [] },
  { name: "Reza", hourlyCost: 31, maxShifts: 5, skill: "junior", unavailableDays: [] },
  { name: "Mina", hourlyCost: 32, maxShifts: 6, skill: "senior", unavailableDays: [0] },
  { name: "Ali", hourlyCost: 18, maxShifts: 5, skill: "junior", unavailableDays: [5] },
  { name: "Neda", hourlyCost: 33, maxShifts: 5, skill: "junior", unavailableDays: [] },
  { name: "Kian", hourlyCost: 38, maxShifts: 6, skill: "senior", unavailableDays: [2] },
  { name: "Tara", hourlyCost: 20, maxShifts: 5, skill: "junior", unavailableDays: [6] },
  { name: "Omid", hourlyCost: 30, maxShifts: 5, skill: "junior", unavailableDays: [] },
  { name: "Lila", hourlyCost: 29, maxShifts: 6, skill: "senior", unavailableDays: [4] },
  { name: "Arash", hourlyCost: 17, maxShifts: 5, skill: "junior", unavailableDays: [] },
  { name: "Dina", hourlyCost: 28, maxShifts: 4, skill: "junior", unavailableDays: [1] },
  { name: "Farhad", hourlyCost: 42, maxShifts: 4, skill: "senior", unavailableDays: [5] },
  { name: "Roya", hourlyCost: 19, maxShifts: 5, skill: "junior", unavailableDays: [] },
  { name: "Babak", hourlyCost: 27, maxShifts: 5, skill: "junior", unavailableDays: [3] },
];
export const SAMPLE_STOPS: Stop[] = (() => {
  const rng = new Rng(2026);
  const names = ["Vanak", "SaadatAbad", "Tajrish", "Shahr-e-Rey", "Karaj Rd", "Punak",
    "Tehranpars", "Narmak", "Sadeghieh", "YousefAbad", "Enghelab", "Azadi",
    "Valiasr", "Mirdamad", "Jordan", "Farmanieh", "Zafaraniyeh", "Pasdaran",
    "Hakimiyeh", "Afshar", "ShadAbad", "Jey", "NaziAbad", "KhaniAbad"];
  return names.map((name) => ({
    name, x: Math.round(rng.range(-28, 28)), y: Math.round(rng.range(-22, 24)),
    demand: rng.int(4, 15),
    windowStart: 8 + rng.int(0, 5), windowEnd: 13 + rng.int(0, 6),
  }));
})();
export const SAMPLE_FLEET: FleetConfig = { vehicles: 4, capacity: 65, speedKmh: 32, startHour: 8, serviceMinutes: 10 };
export const SAMPLE_CHANNELS: Channel[] = [
  { name: "Instagram Ads", maxRevenue: 420000, scale: 38000, minSpend: 3000, maxSpend: 60000 },
  { name: "Google Search", maxRevenue: 360000, scale: 30000, minSpend: 3000, maxSpend: 55000 },
  { name: "SEO / Content", maxRevenue: 210000, scale: 14000, minSpend: 2000, maxSpend: 30000 },
  { name: "Telegram Channel", maxRevenue: 150000, scale: 9000, minSpend: 1000, maxSpend: 22000 },
  { name: "Influencers", maxRevenue: 260000, scale: 42000, minSpend: 0, maxSpend: 50000 },
  { name: "Email / SMS", maxRevenue: 120000, scale: 7000, minSpend: 1000, maxSpend: 18000 },
  { name: "Billboards", maxRevenue: 180000, scale: 52000, minSpend: 0, maxSpend: 45000 },
  { name: "Referral Program", maxRevenue: 140000, scale: 11000, minSpend: 1000, maxSpend: 25000 },
];
export const SAMPLE_BUDGET = 100000;
export const SAMPLE_PRODUCTS: Product[] = [
  { name: "Premium Tea 500g", demand: 900, initialStock: 120, price: 42, unitCost: 18, holdingCost: 1.2, stockoutCost: 9 },
  { name: "Classic Tea 500g", demand: 1400, initialStock: 300, price: 26, unitCost: 13, holdingCost: 0.8, stockoutCost: 5 },
  { name: "Herbal Mix", demand: 650, initialStock: 60, price: 38, unitCost: 15, holdingCost: 1.5, stockoutCost: 8 },
  { name: "Green Tea", demand: 800, initialStock: 200, price: 31, unitCost: 16, holdingCost: 1.0, stockoutCost: 6 },
  { name: "Saffron Blend", demand: 320, initialStock: 25, price: 95, unitCost: 41, holdingCost: 3.5, stockoutCost: 22 },
  { name: "Fruit Infusion", demand: 540, initialStock: 90, price: 29, unitCost: 14, holdingCost: 0.9, stockoutCost: 5 },
  { name: "Economy Pack", demand: 1800, initialStock: 450, price: 15, unitCost: 9, holdingCost: 0.5, stockoutCost: 3 },
  { name: "Gift Box", demand: 410, initialStock: 40, price: 68, unitCost: 30, holdingCost: 2.6, stockoutCost: 15 },
];
export const SAMPLE_CAPACITY = 4200;

export const SAMPLE_CSVS: Record<"employees" | "stops" | "channels" | "products", string> = {
  employees: toCsv(["name", "hourly_cost", "max_shifts", "skill", "unavailable_days"],
    SAMPLE_EMPLOYEES.map((e) => [e.name, e.hourlyCost, e.maxShifts, e.skill, e.unavailableDays.join("|")])),
  stops: toCsv(["name", "x", "y", "demand", "window_start", "window_end"],
    SAMPLE_STOPS.map((s) => [s.name, s.x, s.y, s.demand,
      `${String(s.windowStart).padStart(2, "0")}:00`, `${String(s.windowEnd).padStart(2, "0")}:00`])),
  channels: toCsv(["name", "max_revenue", "scale", "min_spend", "max_spend"],
    SAMPLE_CHANNELS.map((c) => [c.name, c.maxRevenue, c.scale, c.minSpend, c.maxSpend])),
  products: toCsv(["name", "demand", "initial_stock", "price", "unit_cost", "holding_cost", "stockout_cost"],
    SAMPLE_PRODUCTS.map((p) => [p.name, p.demand, p.initialStock, p.price, p.unitCost, p.holdingCost, p.stockoutCost])),
};

/* ------------------------------------------------- printable report */
export interface ReportSection {
  title: string; summary: Array<[string, string]>;
  tableHeaders?: string[]; tableRows?: Array<Array<string | number>>;
}
export function buildReportHtml(title: string, sections: ReportSection[],
                                lang: "fa" | "en" = "fa", generatedAt = new Date()): string {
  const esc = (s: string | number) => String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const dir = lang === "fa" ? "rtl" : "ltr";
  const body = sections.map((sec) => `
    <section><h2>${esc(sec.title)}</h2>
    <table class="summary">${sec.summary.map(([k, v]) =>
      `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
    ${sec.tableHeaders ? `<table class="data"><thead><tr>${sec.tableHeaders.map((h) =>
      `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${(sec.tableRows ?? []).map((r) =>
      `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : ""}
    </section>`).join("");
  return `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8">
<title>${esc(title)}</title><style>
body{font-family:system-ui,Tahoma,sans-serif;color:#18273a;margin:32px;line-height:1.9}
h1{font-size:24px}h2{font-size:18px;border-bottom:2px solid #0e7c86;padding-bottom:4px}
table{border-collapse:collapse;margin:10px 0;width:100%}
th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:start;font-size:14px}
.summary th{width:40%;background:#f1f5f9}.data thead th{background:#0e7c86;color:#fff}
footer{color:#64748b;font-size:12px;margin-top:24px}
@media print{body{margin:12px}}
</style></head><body><h1>${esc(title)}</h1>${body}
<footer>Evolutionary Algorithm Lab v4 · ${esc(generatedAt.toISOString().slice(0, 10))} ·
seeded, reproducible optimisation — verify constraints before operational use.</footer>
</body></html>`;
}
