import test from "node:test";
import assert from "node:assert/strict";
import {
  optimizePricing, pricingProfit, demandAt, parsePricingCsv,
  optimizeWarehouse, warehouseTravel, parseSkusCsv,
  optimizeJobSchedule, evaluateJobSequence, parseJobsCsv,
  summarizeDashboard, can, appendAudit, DEMO_USERS,
  rowsToXlsx, xlsxToRows, rowsToCsv, googleSheetsCsvUrl, crc32,
  SAMPLE_PRICING, SAMPLE_SKUS, SAMPLE_WAREHOUSE, SAMPLE_JOBS, COMPANY_SAMPLE_CSVS,
} from "../dist/company.js";
import { ApiHandler, openApiSpec, API_EXAMPLES } from "../dist/api.js";

test("pricing: optimal prices beat current prices, demand respects elasticity+stock", () => {
  const r = optimizePricing(SAMPLE_PRICING, { seed: 42 });
  assert.ok(r.profit > r.baselineProfit, `${r.profit} > ${r.baselineProfit}`);
  assert.ok(r.profitGainPercent > 1);
  r.prices.forEach((p, i) => {
    assert.ok(p >= SAMPLE_PRICING[i].minPrice && p <= SAMPLE_PRICING[i].maxPrice);
    assert.ok(r.demand[i] <= SAMPLE_PRICING[i].stock);
  });
  assert.ok(demandAt(SAMPLE_PRICING[0], 60) < demandAt(SAMPLE_PRICING[0], 42));
  const again = optimizePricing(SAMPLE_PRICING, { seed: 42 });
  assert.deepEqual(again.prices, r.prices);
});

test("warehouse: slotting cuts picking travel, assignment is a permutation of slots", () => {
  const r = optimizeWarehouse(SAMPLE_SKUS, SAMPLE_WAREHOUSE, { seed: 42 });
  assert.ok(r.travelPerDay < r.baselineTravelPerDay);
  assert.ok(r.travelSavingPercent > 10, `saving ${r.travelSavingPercent}`);
  assert.equal(new Set(r.assignment).size, SAMPLE_SKUS.length);
  const fastest = SAMPLE_SKUS.indexOf(SAMPLE_SKUS.reduce((a, b) => a.picksPerDay > b.picksPerDay ? a : b));
  assert.ok(r.slotDistance[r.assignment[fastest]] <= 13, "fastest SKU near dock");
  assert.throws(() => optimizeWarehouse(SAMPLE_SKUS, { rows: 2, cols: 2, slotCapacity: 6 }));
});

test("job scheduling: beats earliest-due-date on weighted tardiness", () => {
  const r = optimizeJobSchedule(SAMPLE_JOBS, { seed: 42 });
  assert.ok(r.weightedTardiness < r.baselineWeightedTardiness,
    `${r.weightedTardiness} < ${r.baselineWeightedTardiness}`);
  assert.deepEqual([...r.sequence].sort((a, b) => a - b), SAMPLE_JOBS.map((_, i) => i));
  const m = evaluateJobSequence(SAMPLE_JOBS, r.sequence);
  assert.equal(m.makespan, r.makespan);
});

test("company CSV parsers round-trip samples and report bad rows", () => {
  assert.equal(parsePricingCsv(COMPANY_SAMPLE_CSVS.pricing).data.length, SAMPLE_PRICING.length);
  assert.equal(parseSkusCsv(COMPANY_SAMPLE_CSVS.warehouse).data.length, SAMPLE_SKUS.length);
  assert.equal(parseJobsCsv(COMPANY_SAMPLE_CSVS.jobs).data.length, SAMPLE_JOBS.length);
  const bad = parsePricingCsv("name,current_price\nX,notanumber\n");
  assert.ok(bad.errors.length >= 2);
});

test("dashboard summary aggregates scenarios", () => {
  const s = summarizeDashboard([
    { id: "1", name: "a", tool: "pricing", createdAt: "", baseline: 100, optimized: 80, savingPercent: 20, unit: "" },
    { id: "2", name: "b", tool: "warehouse", createdAt: "", baseline: 200, optimized: 150, savingPercent: 25, unit: "m" },
  ]);
  assert.equal(s.count, 2);
  assert.equal(s.best.name, "b");
  assert.ok(Math.abs(s.monthlyProjection - 70 * 4.33) < 0.01);
  assert.equal(summarizeDashboard([]).count, 0);
});

test("roles gate actions and audit log caps", () => {
  assert.ok(can("admin", "manage-users"));
  assert.ok(can("manager", "run") && !can("manager", "manage-users"));
  assert.ok(!can("viewer", "run") && !can("viewer", "export"));
  assert.equal(DEMO_USERS.length, 3);
  let log = [];
  for (let i = 0; i < 250; i++)
    log = appendAudit(log, { at: "", user: "u", role: "admin", action: "x", detail: `${i}` });
  assert.equal(log.length, 200);
  assert.equal(log.at(-1).detail, "249");
});

test("xlsx export/import round-trips headers, numbers and Persian text", async () => {
  const bytes = rowsToXlsx(["name", "price", "شهر"], [["Tea", 42, "تهران"], ["Gift, Box", 68, "شیراز"]]);
  assert.equal(bytes[0], 0x50); // PK zip
  const rows = await xlsxToRows(bytes);
  assert.deepEqual(rows[0], ["name", "price", "شهر"]);
  assert.deepEqual(rows[1], ["Tea", "42", "تهران"]);
  assert.equal(rows[2][0], "Gift, Box");
  assert.ok(rowsToCsv(rows).includes("تهران"));
  assert.ok(crc32(new TextEncoder().encode("123456789")) === 0xcbf43926);
});

test("google sheets URL converts to CSV export", () => {
  assert.equal(
    googleSheetsCsvUrl("https://docs.google.com/spreadsheets/d/ABC-123/edit#gid=7"),
    "https://docs.google.com/spreadsheets/d/ABC-123/export?format=csv&gid=7");
  assert.throws(() => googleSheetsCsvUrl("https://example.com/x"));
});

test("REST API: health, openapi, auth, rate limit, all seven tools", () => {
  const api = new ApiHandler({ apiKeys: ["k"], rateLimitPerMinute: 100 });
  assert.equal(api.handle({ method: "GET", path: "/api/v1/health" }).status, 200);
  const spec = api.handle({ method: "GET", path: "/api/v1/openapi.json" });
  assert.equal(spec.status, 200);
  assert.equal(Object.keys(spec.json.paths).length, 8);
  assert.equal(api.handle({ method: "POST", path: "/api/v1/optimize/pricing", body: {} }).status, 401);
  for (const tool of Object.keys(API_EXAMPLES)) {
    const res = api.handle({ method: "POST", path: `/api/v1/optimize/${tool}`,
      headers: { "x-api-key": "k" },
      body: { ...API_EXAMPLES[tool], generations: 60 } });
    assert.equal(res.status, 200, `${tool}: ${JSON.stringify(res.json).slice(0, 200)}`);
    assert.ok(res.json.result);
  }
  assert.equal(api.audit.length, 7);
  const bad = api.handle({ method: "POST", path: "/api/v1/optimize/pricing",
    headers: { "x-api-key": "k" }, body: { products: "nope" } });
  assert.equal(bad.status, 400);
  const limited = new ApiHandler({ apiKeys: ["k"], rateLimitPerMinute: 1, now: () => 1000 });
  limited.handle({ method: "POST", path: "/api/v1/optimize/pricing",
    headers: { "x-api-key": "k" }, body: { products: API_EXAMPLES.pricing.products, generations: 10 } });
  assert.equal(limited.handle({ method: "POST", path: "/api/v1/optimize/pricing",
    headers: { "x-api-key": "k" }, body: {} }).status, 429);
});
