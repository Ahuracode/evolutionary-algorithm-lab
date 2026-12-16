import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCsv, parseEmployeesCsv, parseStopsCsv, parseChannelsCsv, parseProductsCsv,
  optimizeSchedule, optimizeDelivery, optimizeMarketing, optimizeProduction,
  evaluateSchedule, buildSlots, repairSchedule, naiveSchedule, splitRoutes,
  repairAllocation, channelRevenue, productionProfit, savingsPercent,
  scheduleToCsv, deliveryToCsv, marketingToCsv, productionToCsv, buildReportHtml,
  SAMPLE_EMPLOYEES, SAMPLE_STOPS, SAMPLE_FLEET, SAMPLE_CHANNELS, SAMPLE_BUDGET,
  SAMPLE_PRODUCTS, SAMPLE_CAPACITY, SAMPLE_CSVS,
} from "../dist/business.js";

const fast = { populationSize: 70, generations: 120 };

test("CSV parser handles quotes, semicolons and column-count errors", () => {
  const ok = parseCsv('name;note\n"Sara, A";"said ""hi"""');
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.rows[0].name, "Sara, A");
  assert.equal(ok.rows[0].note, 'said "hi"');
  const bad = parseCsv("a,b\n1\n2,3");
  assert.equal(bad.rows.length, 1);
  assert.match(bad.errors[0].message, /expected 2 columns/);
});

test("employee CSV validation reports line-level errors", () => {
  const { data, errors } = parseEmployeesCsv(
    "name,hourly_cost,max_shifts,skill,unavailable_days\nSara,30,5,senior,5|6\nBad,xx,5,boss,9\n,20,5,junior,");
  assert.equal(data.length, 2);
  assert.deepEqual(data[0].unavailableDays, [5, 6]);
  assert.ok(errors.some((e) => e.line === 3 && /not a number/.test(e.message)));
  assert.ok(errors.some((e) => /skill must be/.test(e.message)));
  assert.ok(errors.some((e) => /unavailable_days/.test(e.message)));
  assert.ok(errors.some((e) => e.line === 4 && /missing name/.test(e.message)));
  const missing = parseEmployeesCsv("name\nSara");
  assert.match(missing.errors[0].message, /missing column/);
});

test("sample CSVs round-trip through the parsers without errors", () => {
  assert.deepEqual(parseEmployeesCsv(SAMPLE_CSVS.employees).errors, []);
  assert.deepEqual(parseStopsCsv(SAMPLE_CSVS.stops).errors, []);
  assert.deepEqual(parseChannelsCsv(SAMPLE_CSVS.channels).errors, []);
  assert.deepEqual(parseProductsCsv(SAMPLE_CSVS.products).errors, []);
  assert.equal(parseStopsCsv(SAMPLE_CSVS.stops).data.length, SAMPLE_STOPS.length);
});

test("shift scheduling: feasible roster, cheaper than manual baseline", () => {
  const r = optimizeSchedule(SAMPLE_EMPLOYEES, undefined, { seed: 42 });
  assert.equal(r.metrics.violations, 0);
  assert.equal(r.baseline.violations, 0);
  assert.ok(r.metrics.cost < r.baseline.cost, `${r.metrics.cost} < ${r.baseline.cost}`);
  assert.ok(r.costSavingPercent > 5, `saving ${r.costSavingPercent}%`);
  // every employee respects max shifts and availability in the final roster
  const slots = buildSlots();
  const check = evaluateSchedule(SAMPLE_EMPLOYEES, slots, r.assignment);
  check.shiftsPerEmployee.forEach((n, i) =>
    assert.ok(n <= SAMPLE_EMPLOYEES[i].maxShifts));
});

test("shift scheduling is seeded and reproducible", () => {
  const a = optimizeSchedule(SAMPLE_EMPLOYEES, undefined, { seed: 7, ...fast });
  const b = optimizeSchedule(SAMPLE_EMPLOYEES, undefined, { seed: 7, ...fast });
  assert.deepEqual(a.assignment, b.assignment);
  assert.equal(a.metrics.cost, b.metrics.cost);
});

test("repair fixes an infeasible roster", () => {
  const slots = buildSlots();
  const broken = naiveSchedule(SAMPLE_EMPLOYEES, slots).map(() => 0); // everyone = Sara
  assert.ok(evaluateSchedule(SAMPLE_EMPLOYEES, slots, broken).violations > 0);
  const fixed = repairSchedule(SAMPLE_EMPLOYEES, slots, broken);
  assert.equal(evaluateSchedule(SAMPLE_EMPLOYEES, slots, fixed).violations, 0);
});

test("delivery: capacity-feasible routes, big distance saving, no lateness", () => {
  const r = optimizeDelivery(SAMPLE_STOPS, SAMPLE_FLEET, { seed: 42 });
  assert.ok(r.metrics.routes.length <= SAMPLE_FLEET.vehicles);
  r.metrics.loads.forEach((load) => assert.ok(load <= SAMPLE_FLEET.capacity));
  const served = r.metrics.routes.flat().sort((a, b) => a - b);
  assert.deepEqual(served, [...Array(SAMPLE_STOPS.length).keys()]); // each stop once
  assert.ok(r.distanceSavingPercent > 30, `saving ${r.distanceSavingPercent}%`);
  assert.ok(r.metrics.lateMinutes < r.baseline.lateMinutes);
  assert.equal(r.metrics.lateMinutes, 0);
});

test("splitRoutes respects capacity and keeps every stop", () => {
  const routes = splitRoutes(SAMPLE_STOPS, [...Array(SAMPLE_STOPS.length).keys()], 40);
  routes.forEach((route) =>
    assert.ok(route.reduce((a, i) => a + SAMPLE_STOPS[i].demand, 0) <= 40 ||
      route.length === 1));
  assert.equal(routes.flat().length, SAMPLE_STOPS.length);
});

test("marketing: budget fully allocated within min/max, revenue beats equal split", () => {
  const r = optimizeMarketing(SAMPLE_CHANNELS, SAMPLE_BUDGET, { seed: 42 });
  const total = r.allocation.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - SAMPLE_BUDGET) < 1, `total ${total}`);
  r.allocation.forEach((spend, i) => {
    assert.ok(spend >= SAMPLE_CHANNELS[i].minSpend - 0.01);
    assert.ok(spend <= SAMPLE_CHANNELS[i].maxSpend + 0.01);
  });
  assert.ok(r.revenue > r.baselineRevenue);
  assert.ok(r.revenueGainPercent > 5, `gain ${r.revenueGainPercent}%`);
  // diminishing returns: doubling spend less than doubles revenue
  const ch = SAMPLE_CHANNELS[0];
  assert.ok(channelRevenue(ch, 20000) < 2 * channelRevenue(ch, 10000));
});

test("repairAllocation clamps and redistributes to the exact budget", () => {
  const alloc = repairAllocation(SAMPLE_CHANNELS,
    SAMPLE_CHANNELS.map(() => 999999), SAMPLE_BUDGET);
  assert.ok(Math.abs(alloc.reduce((a, b) => a + b, 0) - SAMPLE_BUDGET) < 1);
});

test("production: capacity respected, profit beats proportional baseline", () => {
  const r = optimizeProduction(SAMPLE_PRODUCTS, SAMPLE_CAPACITY, { seed: 42 });
  assert.ok(r.production.reduce((a, b) => a + b, 0) <= SAMPLE_CAPACITY + SAMPLE_PRODUCTS.length);
  assert.ok(r.profit > r.baselineProfit);
  assert.ok(r.profitGainPercent > 10, `gain ${r.profitGainPercent}%`);
  assert.ok(r.serviceLevel > 0.7);
  const check = productionProfit(SAMPLE_PRODUCTS, r.production);
  assert.ok(Math.abs(check.profit - r.profit) < 0.01);
});

test("CSV exports and printable report contain the results", () => {
  const s = optimizeSchedule(SAMPLE_EMPLOYEES, undefined, { seed: 1, ...fast });
  assert.match(scheduleToCsv(SAMPLE_EMPLOYEES, s), /day,shift,employee/);
  const d = optimizeDelivery(SAMPLE_STOPS, SAMPLE_FLEET, { seed: 1, ...fast });
  assert.match(deliveryToCsv(SAMPLE_STOPS, d), /vehicle,sequence,stop/);
  const m = optimizeMarketing(SAMPLE_CHANNELS, SAMPLE_BUDGET, { seed: 1, ...fast });
  assert.match(marketingToCsv(SAMPLE_CHANNELS, m), /channel,spend,expected_revenue/);
  const p = optimizeProduction(SAMPLE_PRODUCTS, SAMPLE_CAPACITY, { seed: 1, ...fast });
  assert.match(productionToCsv(SAMPLE_PRODUCTS, p), /product,demand,initial_stock,produce/);
  const html = buildReportHtml("گزارش", [{ title: "شیفت‌بندی",
    summary: [["صرفه‌جویی", "۱۰٪"]], tableHeaders: ["روز"], tableRows: [["دوشنبه"]] }], "fa");
  assert.match(html, /dir="rtl"/);
  assert.match(html, /@media print/);
  assert.match(html, /شیفت‌بندی/);
});

test("savingsPercent sign convention", () => {
  assert.equal(savingsPercent(100, 80), 20);        // cost down = saving
  assert.equal(savingsPercent(100, 120, false), 20); // revenue up = gain
  assert.equal(savingsPercent(0, 5), 0);
});
