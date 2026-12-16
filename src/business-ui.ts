import {
  SAMPLE_CSVS, SAMPLE_BUDGET, SAMPLE_CAPACITY, SAMPLE_FLEET,
  parseEmployeesCsv, parseStopsCsv, parseChannelsCsv, parseProductsCsv,
  optimizeSchedule, optimizeDelivery, optimizeMarketing, optimizeProduction,
  scheduleToCsv, deliveryToCsv, marketingToCsv, productionToCsv,
  channelRevenue, buildReportHtml, type ReportSection, type CsvError,
} from "./business.js";

/** Business optimisation suite UI (v4): four company tools with CSV
 *  import of the company's own data, baseline-vs-optimised savings,
 *  CSV export and a printable report. Bilingual FA/EN, follows the
 *  page language toggle. All computation is local and seeded. */

type Lang = "fa" | "en";
type Tool = "schedule" | "delivery" | "marketing" | "production";
const TOOLS: Tool[] = ["schedule", "delivery", "marketing", "production"];

const T = {
  fa: {
    title: "💼 بهینه‌سازی کسب‌وکار", sub: "ابزار واقعی برای شرکت‌ها: دادهٔ خودتان را با CSV وارد کنید، صرفه‌جویی نسبت به روش دستی را ببینید و نتیجه را خروجی بگیرید. همه‌چیز در مرورگر و با بذر ثابت اجرا می‌شود.",
    schedule: "🗓️ شیفت‌بندی نیروها", delivery: "🚚 مسیر تحویل", marketing: "📣 بودجهٔ بازاریابی", production: "🏭 برنامه‌ریزی تولید",
    scheduleDesc: "جدول شیفت هفتگی با کمترین هزینه، بدون نقض محدودیت: دسترس‌پذیری، حداکثر شیفت، یک شیفت در روز و حضور سرپرست در هر شیفت. ستون‌ها: name, hourly_cost, max_shifts, skill (senior/junior), unavailable_days (مثل 5|6).",
    deliveryDesc: "تقسیم توقف‌ها بین خودروها و ترتیب بازدید با ظرفیت خودرو و پنجرهٔ زمانی. ستون‌ها: name, x, y (کیلومتر از انبار), demand, window_start, window_end (HH:MM).",
    marketingDesc: "تقسیم بودجه بین کانال‌ها با منحنی پاسخ کاهنده؛ هر کانال سقف درآمد و مقیاس اشباع دارد. ستون‌ها: name, max_revenue, scale, min_spend, max_spend.",
    productionDesc: "تقسیم ظرفیت تولید محدود بین محصول‌ها بر اساس حاشیهٔ سود، هزینهٔ نگهداری و جریمهٔ کمبود. ستون‌ها: name, demand, initial_stock, price, unit_cost, holding_cost, stockout_cost.",
    csvLabel: "دادهٔ CSV (قابل ویرایش)", importCsv: "واردات فایل CSV", sample: "دانلود CSV نمونه",
    run: "▶ بهینه‌سازی کن", exportCsv: "خروجی CSV نتیجه", report: "🖨️ گزارش چاپی / PDF",
    seed: "بذر", baseline: "روش دستی (مبنا)", optimized: "بهینه‌شده", saving: "صرفه‌جویی",
    cost: "هزینهٔ هفتگی", violations: "نقض محدودیت", fairness: "انحراف توزیع شیفت",
    distance: "مسافت (km)", time: "زمان مسیر (دقیقه)", late: "تأخیر (دقیقه)", routes: "مسیرها",
    revenue: "درآمد مورد انتظار", roi: "بازده بودجه", profit: "سود", service: "سطح خدمت",
    budget: "بودجه", capacity: "ظرفیت تولید", vehicles: "تعداد خودرو", vehicleCapacity: "ظرفیت هر خودرو",
    morning: "نیروی صبح", evening: "نیروی عصر", night: "نیروی شب",
    errors: "خطاهای اعتبارسنجی CSV", running: "در حال بهینه‌سازی…",
    day: "روز", shift: "شیفت", employees: "نیروها", vehicle: "خودرو", routeStops: "ترتیب توقف‌ها", load: "بار",
    channel: "کانال", spend: "هزینه‌کرد", product: "محصول", produce: "تولید", demand: "تقاضا",
    days: ["دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه", "یکشنبه"],
    shifts: ["صبح", "عصر", "شب"], reportTitle: "گزارش بهینه‌سازی کسب‌وکار",
    note: "مبنا یعنی روش ساده‌ای که شرکت امروز استفاده می‌کند؛ درصد صرفه‌جویی نسبت به همان روش است. پیش از استفادهٔ عملیاتی محدودیت‌ها را بررسی کنید.",
  },
  en: {
    title: "💼 Business optimisation", sub: "Company-ready tools: import your own data as CSV, see the saving versus the manual way, and export the result. Everything runs locally in the browser with a fixed seed.",
    schedule: "🗓️ Shift scheduling", delivery: "🚚 Delivery routes", marketing: "📣 Marketing budget", production: "🏭 Production planning",
    scheduleDesc: "Weekly roster at minimum cost with zero constraint violations: availability, max shifts, one shift per day, a senior on every shift. Columns: name, hourly_cost, max_shifts, skill (senior/junior), unavailable_days (e.g. 5|6).",
    deliveryDesc: "Split stops across vehicles and order visits under vehicle capacity and time windows. Columns: name, x, y (km from depot), demand, window_start, window_end (HH:MM).",
    marketingDesc: "Allocate budget across channels with diminishing-returns response curves; each channel has a revenue ceiling and saturation scale. Columns: name, max_revenue, scale, min_spend, max_spend.",
    productionDesc: "Allocate limited production capacity across products by margin, holding cost and stockout penalty. Columns: name, demand, initial_stock, price, unit_cost, holding_cost, stockout_cost.",
    csvLabel: "CSV data (editable)", importCsv: "Import CSV file", sample: "Download sample CSV",
    run: "▶ Optimise", exportCsv: "Export result CSV", report: "🖨️ Printable report / PDF",
    seed: "Seed", baseline: "Manual baseline", optimized: "Optimised", saving: "Saving",
    cost: "Weekly cost", violations: "Constraint violations", fairness: "Shift-distribution std",
    distance: "Distance (km)", time: "Route time (min)", late: "Late (min)", routes: "Routes",
    revenue: "Expected revenue", roi: "Budget ROI", profit: "Profit", service: "Service level",
    budget: "Budget", capacity: "Production capacity", vehicles: "Vehicles", vehicleCapacity: "Capacity per vehicle",
    morning: "Morning staff", evening: "Evening staff", night: "Night staff",
    errors: "CSV validation errors", running: "Optimising…",
    day: "Day", shift: "Shift", employees: "Employees", vehicle: "Vehicle", routeStops: "Stop order", load: "Load",
    channel: "Channel", spend: "Spend", product: "Product", produce: "Produce", demand: "Demand",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    shifts: ["Morning", "Evening", "Night"], reportTitle: "Business optimisation report",
    note: "Baseline = the simple method a company uses today; the saving percent is versus that method. Verify constraints before operational use.",
  },
} as const;

let lang: Lang = document.documentElement.lang === "en" ? "en" : "fa";
let tool: Tool = "schedule";
const csvText: Record<Tool, string> = {
  schedule: SAMPLE_CSVS.employees, delivery: SAMPLE_CSVS.stops,
  marketing: SAMPLE_CSVS.channels, production: SAMPLE_CSVS.products,
};
interface ToolResult { kpis: Array<[string, string, string]>; savingPct: number;
  headers: string[]; rows: Array<Array<string | number>>; csv: string; }
const results = new Map<Tool, ToolResult>();

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string | number) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (n: number) => Math.round(n).toLocaleString(lang === "fa" ? "fa-IR" : "en-US");
const pct = (n: number) => `${n.toFixed(1)}٪`.replace("٪", lang === "fa" ? "٪" : "%");

function download(name: string, content: string, type = "text/csv"): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function paramFields(): string {
  const t = T[lang];
  const field = (id: string, label: string, value: number) =>
    `<label class="biz-param"><span>${label}</span><input id="${id}" type="number" value="${value}"></label>`;
  if (tool === "schedule") return field("bizMorning", t.morning, 3) + field("bizEvening", t.evening, 3) + field("bizNight", t.night, 2);
  if (tool === "delivery") return field("bizVehicles", t.vehicles, SAMPLE_FLEET.vehicles) + field("bizVehCap", t.vehicleCapacity, SAMPLE_FLEET.capacity);
  if (tool === "marketing") return field("bizBudget", t.budget, SAMPLE_BUDGET);
  return field("bizCapacity", t.capacity, SAMPLE_CAPACITY);
}
const paramVal = (id: string, fallback: number) => {
  const el = document.getElementById(id) as HTMLInputElement | null;
  const v = el ? Number(el.value) : NaN;
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

function render(): void {
  const t = T[lang];
  $("bizTitle").textContent = t.title;
  $("bizSub").textContent = t.sub;
  $("bizTabs").innerHTML = TOOLS.map((x) =>
    `<button data-biz-tool="${x}" class="${x === tool ? "on" : ""}">${t[x]}</button>`).join("");
  $("bizDesc").textContent = t[`${tool}Desc` as const];
  ($("bizCsv") as HTMLTextAreaElement).value = csvText[tool];
  $("bizCsvLabel").textContent = t.csvLabel;
  $("bizImportBtn").textContent = t.importCsv;
  $("bizSampleBtn").textContent = t.sample;
  $("bizRunBtn").textContent = t.run;
  $("bizExportBtn").textContent = t.exportCsv;
  $("bizReportBtn").textContent = t.report;
  $("bizSeedLabel").textContent = t.seed;
  $("bizNote").textContent = t.note;
  $("bizParams").innerHTML = paramFields();
  document.querySelectorAll<HTMLButtonElement>("[data-biz-tool]").forEach((b) => {
    b.onclick = () => { tool = b.dataset.bizTool as Tool; render(); run(); };
  });
  renderResult();
}
function renderResult(): void {
  const t = T[lang], r = results.get(tool);
  const box = $("bizResult");
  if (!r) { box.innerHTML = ""; return; }
  box.innerHTML = `
    <div class="biz-saving">${t.saving}: <b>${pct(r.savingPct)}</b>
      <span>(${t.baseline} ← ${t.optimized})</span></div>
    <div class="biz-kpis">${r.kpis.map(([label, base, opt]) => `
      <div class="biz-kpi"><div class="biz-kpi-label">${esc(label)}</div>
      <div>${t.baseline}: <b>${esc(base)}</b></div>
      <div>${t.optimized}: <b class="biz-good">${esc(opt)}</b></div></div>`).join("")}
    </div>
    <div class="biz-table-wrap"><table class="biz-table"><thead><tr>
      ${r.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${r.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}
      </tbody></table></div>`;
}
function showErrors(errors: CsvError[]): void {
  const t = T[lang];
  $("bizErrors").innerHTML = errors.length
    ? `<b>${t.errors}:</b><ul>${errors.slice(0, 12).map((e) =>
        `<li>line ${e.line}: ${esc(e.message)}</li>`).join("")}</ul>` : "";
}
function run(): void {
  const t = T[lang];
  csvText[tool] = ($("bizCsv") as HTMLTextAreaElement).value;
  const seed = paramVal("bizSeed", 42);
  $("bizResult").innerHTML = `<p>${t.running}</p>`;
  // Let the "running" label paint before the synchronous optimisation.
  setTimeout(() => {
    try {
      if (tool === "schedule") {
        const { data, errors } = parseEmployeesCsv(csvText.schedule);
        showErrors(errors);
        const r = optimizeSchedule(data, {
          morning: paramVal("bizMorning", 3), evening: paramVal("bizEvening", 3),
          night: paramVal("bizNight", 2), weekendScale: 0.65,
        }, { seed });
        const rows: Array<Array<string | number>> = [];
        r.slots.forEach((slot, si) => {
          const names: string[] = [];
          let g = 0;
          r.slots.forEach((s, i) => { for (let k = 0; k < s.needed; k++, g++) if (i === si) names.push(data[r.assignment[g]].name); });
          rows.push([t.days[slot.day], t.shifts[slot.shift], names.join("، ")]);
        });
        results.set(tool, { savingPct: r.costSavingPercent, csv: scheduleToCsv(data, r),
          headers: [t.day, t.shift, t.employees], rows,
          kpis: [[t.cost, fmt(r.baseline.cost), fmt(r.metrics.cost)],
            [t.violations, String(r.baseline.violations), String(r.metrics.violations)],
            [t.fairness, r.baseline.fairnessStd.toFixed(2), r.metrics.fairnessStd.toFixed(2)]] });
      } else if (tool === "delivery") {
        const { data, errors } = parseStopsCsv(csvText.delivery);
        showErrors(errors);
        const r = optimizeDelivery(data, { ...SAMPLE_FLEET,
          vehicles: Math.round(paramVal("bizVehicles", SAMPLE_FLEET.vehicles)),
          capacity: paramVal("bizVehCap", SAMPLE_FLEET.capacity) }, { seed });
        results.set(tool, { savingPct: r.distanceSavingPercent, csv: deliveryToCsv(data, r),
          headers: [t.vehicle, t.routeStops, t.load],
          rows: r.metrics.routes.map((route, i) => [i + 1,
            route.map((s) => data[s].name).join(" ← "), r.metrics.loads[i]]),
          kpis: [[t.distance, r.baseline.distanceKm.toFixed(0), r.metrics.distanceKm.toFixed(0)],
            [t.time, fmt(r.baseline.durationMinutes), fmt(r.metrics.durationMinutes)],
            [t.late, fmt(r.baseline.lateMinutes), fmt(r.metrics.lateMinutes)],
            [t.routes, String(r.baseline.routes.length), String(r.metrics.routes.length)]] });
      } else if (tool === "marketing") {
        const { data, errors } = parseChannelsCsv(csvText.marketing);
        showErrors(errors);
        const budget = paramVal("bizBudget", SAMPLE_BUDGET);
        const r = optimizeMarketing(data, budget, { seed });
        results.set(tool, { savingPct: r.revenueGainPercent, csv: marketingToCsv(data, r),
          headers: [t.channel, t.spend, t.revenue, `${t.baseline} ${t.spend}`],
          rows: data.map((ch, i) => [ch.name, fmt(r.allocation[i]),
            fmt(channelRevenue(ch, r.allocation[i])), fmt(r.baselineAllocation[i])]),
          kpis: [[t.revenue, fmt(r.baselineRevenue), fmt(r.revenue)],
            [t.roi, pct(r.baselineRoi * 100), pct(r.roi * 100)],
            [t.budget, fmt(budget), fmt(r.allocation.reduce((a, b) => a + b, 0))]] });
      } else {
        const { data, errors } = parseProductsCsv(csvText.production);
        showErrors(errors);
        const r = optimizeProduction(data, paramVal("bizCapacity", SAMPLE_CAPACITY), { seed });
        results.set(tool, { savingPct: r.profitGainPercent, csv: productionToCsv(data, r),
          headers: [t.product, t.demand, t.produce, `${t.baseline} ${t.produce}`],
          rows: data.map((p, i) => [p.name, fmt(p.demand), fmt(r.production[i]), fmt(r.baselineProduction[i])]),
          kpis: [[t.profit, fmt(r.baselineProfit), fmt(r.profit)],
            [t.service, pct(r.baselineServiceLevel * 100), pct(r.serviceLevel * 100)]] });
      }
    } catch (err) {
      showErrors([{ line: 0, message: err instanceof Error ? err.message : String(err) }]);
      results.delete(tool);
    }
    renderResult();
  }, 30);
}
function report(): void {
  const t = T[lang];
  const sections: ReportSection[] = TOOLS.filter((x) => results.has(x)).map((x) => {
    const r = results.get(x)!;
    return { title: t[x],
      summary: [[t.saving, pct(r.savingPct)],
        ...r.kpis.map(([label, base, opt]) =>
          [label, `${t.baseline}: ${base} ← ${t.optimized}: ${opt}`] as [string, string])],
      tableHeaders: r.headers, tableRows: r.rows };
  });
  const html = buildReportHtml(t.reportTitle, sections, lang);
  const win = window.open("", "_blank");
  if (win) { win.document.write(html); win.document.close(); win.focus(); win.print(); }
  else download("business-report.html", html, "text/html");
}

export function initBusiness(): void {
  if (!$("business")) return;
  $("bizRunBtn").onclick = run;
  $("bizSampleBtn").onclick = () => download(`${tool}-sample.csv`, SAMPLE_CSVS[
    tool === "schedule" ? "employees" : tool === "delivery" ? "stops" :
    tool === "marketing" ? "channels" : "products"]);
  $("bizImportBtn").onclick = () => ($("bizFile") as HTMLInputElement).click();
  ($("bizFile") as HTMLInputElement).onchange = async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    csvText[tool] = await file.text();
    ($("bizCsv") as HTMLTextAreaElement).value = csvText[tool];
    run();
  };
  $("bizExportBtn").onclick = () => {
    const r = results.get(tool);
    if (r) download(`${tool}-optimized.csv`, r.csv);
  };
  $("bizReportBtn").onclick = report;
  new MutationObserver(() => {
    const next: Lang = document.documentElement.lang === "en" ? "en" : "fa";
    if (next !== lang) { lang = next; results.clear(); render(); run(); }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  render();
  run();
}
initBusiness();
