import {
  COMPANY_SAMPLE_CSVS, SAMPLE_WAREHOUSE,
  parsePricingCsv, parseSkusCsv, parseJobsCsv,
  optimizePricing, optimizeWarehouse, optimizeJobSchedule,
  pricingToCsv, warehouseToCsv, jobScheduleToCsv,
  summarizeDashboard, can, DEMO_USERS, appendAudit,
  rowsToXlsx, xlsxToRows, rowsToCsv, googleSheetsCsvUrl,
  type Role, type Scenario, type AuditEntry,
} from "./company.js";
import { parseCsv, type CsvError } from "./business.js";
import { ApiHandler, API_EXAMPLES } from "./api.js";

/** Company platform UI (v5): management dashboard with saved scenarios,
 *  dynamic pricing / warehouse slotting / production scheduling tools,
 *  demo multi-user roles + audit history, Excel & Google Sheets
 *  import/export, and a REST API playground. Bilingual FA/EN.
 *  Demo auth is local-only — production needs real auth (docs/COMPANY.md). */

type Lang = "fa" | "en";
type Tool = "pricing" | "warehouse" | "jobs";
const TOOLS: Tool[] = ["pricing", "warehouse", "jobs"];

const T = {
  fa: {
    title: "🏢 سکوی شرکتی", sub: "داشبورد مدیریتی، قیمت‌گذاری پویا، چیدمان انبار، زمان‌بندی تولید، کاربران و ممیزی، اکسل و گوگل‌شیت و API — همه با همان موتور تکاملی.",
    dashboard: "📊 داشبورد مدیریتی", scenarios: "سناریوهای ذخیره‌شده", avgSaving: "میانگین صرفه‌جویی",
    monthly: "پیش‌بینی صرفه‌جویی ماهانه", best: "بهترین سناریو", clearScenarios: "پاک کردن سناریوها",
    noScenarios: "هنوز سناریویی نیست؛ یک ابزار را اجرا کنید تا نتیجه اینجا ذخیره شود.",
    pricing: "💲 قیمت‌گذاری پویا", warehouse: "📦 چیدمان انبار", jobs: "🏭 زمان‌بندی تولید",
    pricingDesc: "قیمت بهینه هر محصول با کشش تقاضا و سقف موجودی. ستون‌ها: name, current_price, unit_cost, base_demand, elasticity, stock, min_price, max_price.",
    warehouseDesc: "جای هر کالا در قفسه‌ها برای کمینه مسیر برداشت روزانه؛ کالای پرفروش نزدیک درِ انبار. ستون‌ها: name, picks_per_day, cube, weight_kg.",
    jobsDesc: "ترتیب سفارش‌ها روی خط تولید برای کمینه تأخیر وزنی و تعویض تنظیم. ستون‌ها: name, processing_hours, due_hour, weight, setup_group.",
    run: "▶ بهینه‌سازی کن", exportCsv: "خروجی CSV", exportXlsx: "خروجی Excel",
    importFile: "واردات CSV/Excel", sheets: "واردات از گوگل‌شیت", sheetsPrompt: "لینک گوگل‌شیت (اشتراک: هرکس با لینک)",
    sample: "CSV نمونه", seed: "بذر", saving: "بهبود نسبت به مبنا", baseline: "مبنا", optimized: "بهینه",
    profit: "سود", revenue: "درآمد", travel: "مسیر برداشت روزانه (متر)", tardiness: "تأخیر وزنی",
    makespan: "پایان کار (ساعت)", setups: "تعویض تنظیم", errors: "خطاهای داده", running: "در حال بهینه‌سازی…",
    user: "کاربر", role: "نقش", audit: "🕵️ تاریخچهٔ ممیزی", noAudit: "هنوز رویدادی ثبت نشده.",
    viewerNote: "نقش بیننده فقط مشاهده می‌کند؛ برای اجرا مدیر یا ادمین شوید.",
    api: "🔌 زمین بازی API", apiDesc: "همان هندلر REST که روی سرور اجرا می‌شود، اینجا در مرورگر صدا زده می‌شود. روی سرور: npm run api و کلید در هدر x-api-key.",
    apiRun: "ارسال درخواست", apiTool: "ابزار API",
    rows: "ردیف", cols: "ستون انبار", whRows: "ردیف قفسه",
    product: "محصول", current: "قیمت فعلی", optimal: "قیمت بهینه", demand: "تقاضای مورد انتظار",
    sku: "کالا", slot: "قفسه", distance: "فاصله (متر)", picks: "برداشت روزانه",
    seq: "ترتیب", job: "سفارش", group: "گروه تنظیم", due: "موعد", completion: "پایان",
    authNote: "ورود نمایشی محلی است؛ برای تولید احراز هویت واقعی لازم است (مستندات سکوی شرکتی).",
  },
  en: {
    title: "🏢 Company platform", sub: "Management dashboard, dynamic pricing, warehouse slotting, production scheduling, users & audit, Excel & Google Sheets, and a REST API — all on the same evolutionary engine.",
    dashboard: "📊 Management dashboard", scenarios: "Saved scenarios", avgSaving: "Average saving",
    monthly: "Projected monthly saving", best: "Best scenario", clearScenarios: "Clear scenarios",
    noScenarios: "No scenarios yet — run a tool and its result is saved here.",
    pricing: "💲 Dynamic pricing", warehouse: "📦 Warehouse slotting", jobs: "🏭 Production scheduling",
    pricingDesc: "Optimal price per product under demand elasticity and stock caps. Columns: name, current_price, unit_cost, base_demand, elasticity, stock, min_price, max_price.",
    warehouseDesc: "Slot every SKU to minimise daily picking travel; fast movers near the dock. Columns: name, picks_per_day, cube, weight_kg.",
    jobsDesc: "Sequence orders on the line to minimise weighted tardiness and setup changes. Columns: name, processing_hours, due_hour, weight, setup_group.",
    run: "▶ Optimise", exportCsv: "Export CSV", exportXlsx: "Export Excel",
    importFile: "Import CSV/Excel", sheets: "Import Google Sheet", sheetsPrompt: "Google Sheets link (shared: anyone with link)",
    sample: "Sample CSV", seed: "Seed", saving: "Improvement vs baseline", baseline: "Baseline", optimized: "Optimised",
    profit: "Profit", revenue: "Revenue", travel: "Daily picking travel (m)", tardiness: "Weighted tardiness",
    makespan: "Makespan (h)", setups: "Setups", errors: "Data errors", running: "Optimising…",
    user: "User", role: "Role", audit: "🕵️ Audit history", noAudit: "No events yet.",
    viewerNote: "Viewer role is read-only; switch to manager or admin to run tools.",
    api: "🔌 API playground", apiDesc: "The same REST handler that runs on the server, called here in the browser. On a server: npm run api, key in the x-api-key header.",
    apiRun: "Send request", apiTool: "API tool",
    rows: "rows", cols: "Warehouse cols", whRows: "Warehouse rows",
    product: "Product", current: "Current price", optimal: "Optimal price", demand: "Expected demand",
    sku: "SKU", slot: "Slot", distance: "Distance (m)", picks: "Picks/day",
    seq: "Seq", job: "Job", group: "Setup group", due: "Due", completion: "Completion",
    authNote: "Demo login is local-only; production needs real authentication (see Company docs).",
  },
} as const;

let lang: Lang = document.documentElement.lang === "en" ? "en" : "fa";
let tool: Tool = "pricing";
let user = DEMO_USERS[1]; // manager
const csvText: Record<Tool, string> = {
  pricing: COMPANY_SAMPLE_CSVS.pricing, warehouse: COMPANY_SAMPLE_CSVS.warehouse,
  jobs: COMPANY_SAMPLE_CSVS.jobs,
};
interface ToolResult { savingPct: number; kpis: Array<[string, string, string]>;
  headers: string[]; rows: Array<Array<string | number>>; csv: string;
  baseline: number; optimized: number; unit: string; }
const results = new Map<Tool, ToolResult>();

const store = {
  get<T>(key: string, fallback: T): T {
    try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
    catch { return fallback; }
  },
  set(key: string, value: unknown): void {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  },
};
let scenarios: Scenario[] = store.get("eal-scenarios", []);
let audit: AuditEntry[] = store.get("eal-audit", []);

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string | number) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (n: number) => Math.round(n).toLocaleString(lang === "fa" ? "fa-IR" : "en-US");
const pct = (n: number) => `${n.toFixed(1)}${lang === "fa" ? "٪" : "%"}`;

function logAudit(action: string, detail: string): void {
  audit = appendAudit(audit, { at: new Date().toISOString(), user: user.username,
    role: user.role, action, detail });
  store.set("eal-audit", audit);
  renderAudit();
}
function download(name: string, content: BlobPart, type: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function renderDashboard(): void {
  const t = T[lang];
  const s = summarizeDashboard(scenarios);
  $("coDashTitle").textContent = t.dashboard;
  $("coDash").innerHTML = !s.count ? `<p>${t.noScenarios}</p>` : `
    <div class="biz-kpis">
      <div class="biz-kpi"><div class="biz-kpi-label">${t.scenarios}</div><b>${fmt(s.count)}</b></div>
      <div class="biz-kpi"><div class="biz-kpi-label">${t.avgSaving}</div><b class="biz-good">${pct(s.totalSavingPercent)}</b></div>
      <div class="biz-kpi"><div class="biz-kpi-label">${t.monthly}</div><b class="biz-good">${fmt(s.monthlyProjection)}</b></div>
      <div class="biz-kpi"><div class="biz-kpi-label">${t.best}</div><b>${esc(s.best?.name ?? "")} · ${pct(s.best?.savingPercent ?? 0)}</b></div>
    </div>
    <div class="biz-table-wrap"><table class="biz-table"><thead><tr>
      <th>${t.scenarios}</th><th>${t.saving}</th><th>${t.baseline}</th><th>${t.optimized}</th></tr></thead>
      <tbody>${scenarios.slice(-8).reverse().map((x) => `<tr><td>${esc(x.name)}</td>
        <td><b class="biz-good">${pct(x.savingPercent)}</b></td><td>${fmt(x.baseline)} ${esc(x.unit)}</td>
        <td>${fmt(x.optimized)} ${esc(x.unit)}</td></tr>`).join("")}</tbody></table></div>`;
  drawDashChart();
}
function drawDashChart(): void {
  const canvas = $("coChart") as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  const s = summarizeDashboard(scenarios);
  if (!s.byTool.length) return;
  const max = Math.max(10, ...s.byTool.map((x) => x.avgSavingPercent));
  const bw = Math.min(90, (w - 40) / s.byTool.length - 14);
  s.byTool.forEach((x, i) => {
    const bh = (x.avgSavingPercent / max) * (h - 56);
    const bx = 24 + i * (bw + 14);
    ctx.fillStyle = "#0e7c86";
    ctx.fillRect(bx, h - 30 - bh, bw, bh);
    ctx.fillStyle = "#18273a"; ctx.font = "12px system-ui"; ctx.textAlign = "center";
    ctx.fillText(`${x.avgSavingPercent.toFixed(1)}%`, bx + bw / 2, h - 36 - bh);
    ctx.fillText(x.tool, bx + bw / 2, h - 12);
  });
}
function renderAudit(): void {
  const t = T[lang];
  $("coAuditTitle").textContent = t.audit;
  $("coAudit").innerHTML = audit.length
    ? `<div class="biz-table-wrap"><table class="biz-table"><tbody>${
        audit.slice(-8).reverse().map((e) => `<tr><td>${esc(e.at.slice(0, 16).replace("T", " "))}</td>
          <td>${esc(e.user)} (${esc(e.role)})</td><td>${esc(e.action)}</td><td>${esc(e.detail)}</td></tr>`).join("")
      }</tbody></table></div>`
    : `<p>${t.noAudit}</p>`;
}
function renderResult(): void {
  const t = T[lang], r = results.get(tool);
  $("coResult").innerHTML = !r ? "" : `
    <div class="biz-saving">${t.saving}: <b>${pct(r.savingPct)}</b></div>
    <div class="biz-kpis">${r.kpis.map(([label, base, opt]) => `
      <div class="biz-kpi"><div class="biz-kpi-label">${esc(label)}</div>
      <div>${t.baseline}: <b>${esc(base)}</b></div>
      <div>${t.optimized}: <b class="biz-good">${esc(opt)}</b></div></div>`).join("")}</div>
    <div class="biz-table-wrap"><table class="biz-table"><thead><tr>
      ${r.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${r.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}
      </tbody></table></div>`;
}
function showErrors(errors: CsvError[]): void {
  $("coErrors").innerHTML = errors.length
    ? `<b>${T[lang].errors}:</b><ul>${errors.slice(0, 10).map((e) =>
        `<li>line ${e.line}: ${esc(e.message)}</li>`).join("")}</ul>` : "";
}
function render(): void {
  const t = T[lang];
  $("coTitle").textContent = t.title;
  $("coSub").textContent = t.sub;
  $("coTabs").innerHTML = TOOLS.map((x) =>
    `<button data-co-tool="${x}" class="${x === tool ? "on" : ""}">${t[x]}</button>`).join("");
  $("coDesc").textContent = t[`${tool}Desc` as const];
  ($("coCsv") as HTMLTextAreaElement).value = csvText[tool];
  $("coRunBtn").textContent = t.run;
  $("coImportBtn").textContent = t.importFile;
  $("coSheetsBtn").textContent = t.sheets;
  $("coSampleBtn").textContent = t.sample;
  $("coExportBtn").textContent = t.exportCsv;
  $("coXlsxBtn").textContent = t.exportXlsx;
  $("coSeedLabel").textContent = t.seed;
  $("coUserLabel").textContent = `${t.user} / ${t.role}`;
  $("coAuthNote").textContent = t.authNote;
  $("coViewerNote").textContent = can(user.role, "run") ? "" : t.viewerNote;
  $("coClearBtn").textContent = t.clearScenarios;
  $("coApiTitle").textContent = t.api;
  $("coApiDesc").textContent = t.apiDesc;
  $("coApiRunBtn").textContent = t.apiRun;
  $("coParams").innerHTML = tool === "warehouse"
    ? `<label class="biz-param"><span>${t.whRows}</span><input id="coWhRows" type="number" value="${SAMPLE_WAREHOUSE.rows}"></label>
       <label class="biz-param"><span>${t.cols}</span><input id="coWhCols" type="number" value="${SAMPLE_WAREHOUSE.cols}"></label>`
    : "";
  const sel = $("coUser") as HTMLSelectElement;
  sel.innerHTML = DEMO_USERS.map((u) =>
    `<option value="${u.username}" ${u.username === user.username ? "selected" : ""}>${u.username} — ${u.role}</option>`).join("");
  document.querySelectorAll<HTMLButtonElement>("[data-co-tool]").forEach((b) => {
    b.onclick = () => { tool = b.dataset.coTool as Tool; render(); run(); };
  });
  renderDashboard(); renderAudit(); renderResult();
}
const paramVal = (id: string, fallback: number) => {
  const el = document.getElementById(id) as HTMLInputElement | null;
  const v = el ? Number(el.value) : NaN;
  return Number.isFinite(v) && v > 0 ? v : fallback;
};
function run(): void {
  const t = T[lang];
  if (!can(user.role, "run")) { renderResult(); return; }
  csvText[tool] = ($("coCsv") as HTMLTextAreaElement).value;
  const seed = paramVal("coSeed", 42);
  $("coResult").innerHTML = `<p>${t.running}</p>`;
  setTimeout(() => {
    try {
      if (tool === "pricing") {
        const { data, errors } = parsePricingCsv(csvText.pricing);
        showErrors(errors);
        const r = optimizePricing(data, { seed });
        results.set(tool, { savingPct: r.profitGainPercent, csv: pricingToCsv(data, r),
          headers: [t.product, t.current, t.optimal, t.demand],
          rows: data.map((p, i) => [p.name, p.currentPrice, r.prices[i], fmt(r.demand[i])]),
          kpis: [[t.profit, fmt(r.baselineProfit), fmt(r.profit)],
            [t.revenue, fmt(r.baselineRevenue), fmt(r.revenue)]],
          baseline: r.baselineProfit, optimized: r.profit, unit: "" });
      } else if (tool === "warehouse") {
        const { data, errors } = parseSkusCsv(csvText.warehouse);
        showErrors(errors);
        const cfg = { rows: Math.round(paramVal("coWhRows", SAMPLE_WAREHOUSE.rows)),
          cols: Math.round(paramVal("coWhCols", SAMPLE_WAREHOUSE.cols)),
          slotCapacity: SAMPLE_WAREHOUSE.slotCapacity };
        const r = optimizeWarehouse(data, cfg, { seed });
        results.set(tool, { savingPct: r.travelSavingPercent, csv: warehouseToCsv(data, r, cfg),
          headers: [t.sku, t.slot, t.distance, t.picks],
          rows: data.map((s, i) => [s.name,
            `R${Math.floor(r.assignment[i] / cfg.cols) + 1}C${(r.assignment[i] % cfg.cols) + 1}`,
            r.slotDistance[r.assignment[i]], s.picksPerDay]),
          kpis: [[t.travel, fmt(r.baselineTravelPerDay), fmt(r.travelPerDay)]],
          baseline: r.baselineTravelPerDay, optimized: r.travelPerDay, unit: "m" });
      } else {
        const { data, errors } = parseJobsCsv(csvText.jobs);
        showErrors(errors);
        const r = optimizeJobSchedule(data, { seed });
        results.set(tool, { savingPct: r.tardinessSavingPercent, csv: jobScheduleToCsv(data, r),
          headers: [t.seq, t.job, t.group, t.due, t.completion],
          rows: r.sequence.map((idx, k) => [k + 1, data[idx].name, data[idx].setupGroup,
            data[idx].dueHour, r.completion[idx].toFixed(1)]),
          kpis: [[t.tardiness, r.baselineWeightedTardiness.toFixed(1), r.weightedTardiness.toFixed(1)],
            [t.makespan, r.baselineMakespan.toFixed(1), r.makespan.toFixed(1)],
            [t.setups, "—", String(r.setups)]],
          baseline: r.baselineWeightedTardiness, optimized: r.weightedTardiness, unit: "" });
      }
      const r = results.get(tool)!;
      scenarios = [...scenarios, {
        id: `${Date.now()}`, name: `${t[tool]} · seed ${seed}`, tool,
        createdAt: new Date().toISOString(), baseline: r.baseline,
        optimized: r.optimized, savingPercent: r.savingPct, unit: r.unit,
      }].slice(-50);
      store.set("eal-scenarios", scenarios);
      logAudit("run", `${tool} seed=${seed} saving=${r.savingPct.toFixed(1)}%`);
      renderDashboard();
    } catch (err) {
      showErrors([{ line: 0, message: err instanceof Error ? err.message : String(err) }]);
      results.delete(tool);
    }
    renderResult();
  }, 30);
}

export function initCompany(): void {
  if (!$("company")) return;
  $("coRunBtn").onclick = run;
  $("coSampleBtn").onclick = () =>
    download(`${tool}-sample.csv`, COMPANY_SAMPLE_CSVS[tool], "text/csv");
  $("coImportBtn").onclick = () => {
    if (!can(user.role, "import")) return;
    ($("coFile") as HTMLInputElement).click();
  };
  ($("coFile") as HTMLInputElement).onchange = async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (/\.xlsx$/i.test(file.name)) {
      const rows = await xlsxToRows(new Uint8Array(await file.arrayBuffer()));
      csvText[tool] = rowsToCsv(rows);
      logAudit("import-xlsx", `${file.name} ${rows.length} rows`);
    } else {
      csvText[tool] = await file.text();
      logAudit("import-csv", file.name);
    }
    ($("coCsv") as HTMLTextAreaElement).value = csvText[tool];
    run();
  };
  $("coSheetsBtn").onclick = async () => {
    if (!can(user.role, "import")) return;
    const url = window.prompt(T[lang].sheetsPrompt);
    if (!url) return;
    try {
      const res = await fetch(googleSheetsCsvUrl(url));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      csvText[tool] = await res.text();
      ($("coCsv") as HTMLTextAreaElement).value = csvText[tool];
      logAudit("import-sheets", url.slice(0, 80));
      run();
    } catch (err) {
      showErrors([{ line: 0, message: err instanceof Error ? err.message : String(err) }]);
    }
  };
  $("coExportBtn").onclick = () => {
    const r = results.get(tool);
    if (r && can(user.role, "export")) {
      download(`${tool}-optimized.csv`, r.csv, "text/csv");
      logAudit("export-csv", tool);
    }
  };
  $("coXlsxBtn").onclick = () => {
    const r = results.get(tool);
    if (!r || !can(user.role, "export")) return;
    const { headers, rows } = parseCsv(r.csv);
    const data = rows.map((rec) => headers.map((h) => {
      const v = rec[h];
      return v !== "" && Number.isFinite(Number(v)) ? Number(v) : v;
    }));
    download(`${tool}-optimized.xlsx`, rowsToXlsx(headers, data) as BlobPart,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    logAudit("export-xlsx", tool);
  };
  ($("coUser") as HTMLSelectElement).onchange = (ev) => {
    const name = (ev.target as HTMLSelectElement).value;
    user = DEMO_USERS.find((u) => u.username === name) ?? user;
    logAudit("login", `${user.username} (${user.role})`);
    render();
  };
  $("coClearBtn").onclick = () => {
    scenarios = []; store.set("eal-scenarios", scenarios);
    logAudit("clear-scenarios", "");
    renderDashboard();
  };
  const apiTool = $("coApiTool") as HTMLSelectElement;
  apiTool.innerHTML = Object.keys(API_EXAMPLES)
    .map((k) => `<option value="${k}">${k}</option>`).join("");
  const apiBody = $("coApiBody") as HTMLTextAreaElement;
  const setExample = () => {
    apiBody.value = JSON.stringify(API_EXAMPLES[apiTool.value], null, 1).slice(0, 4000);
  };
  apiTool.onchange = setExample;
  setExample();
  $("coApiRunBtn").onclick = () => {
    const handler = new ApiHandler({ apiKeys: ["demo-key"] });
    let body: unknown = {};
    try { body = JSON.parse(apiBody.value); }
    catch { $("coApiOut").textContent = "invalid JSON"; return; }
    const res = handler.handle({ method: "POST",
      path: `/api/v1/optimize/${apiTool.value}`,
      headers: { "x-api-key": "demo-key" }, body });
    $("coApiOut").textContent =
      `HTTP ${res.status}\n` + JSON.stringify(res.json, null, 1).slice(0, 3000);
    logAudit("api-playground", apiTool.value);
  };
  new MutationObserver(() => {
    const next: Lang = document.documentElement.lang === "en" ? "en" : "fa";
    if (next !== lang) { lang = next; results.clear(); render(); run(); }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  render();
  run();
}
initCompany();
