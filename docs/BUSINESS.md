# 💼 Business optimisation suite (v4) — بهینه‌سازی کسب‌وکار

Company-ready tools built on the same seeded GA engine as the lab worlds.
A company imports **its own data as CSV**, the optimiser compares itself
against the simple method used today (the *baseline*), and reports the
saving. Results export as CSV and as a printable report (print → PDF).
Everything runs locally in the browser; no data leaves the machine.

**Live:** https://ahuracode.github.io/evolutionary-algorithm-lab/#business

## The four tools

| Tool | Company problem | Constraints honoured | Naive baseline |
|---|---|---|---|
| 🗓️ **Shift scheduling** | weekly roster at minimum wage cost | availability days, max shifts/week, one shift per day, a senior on every shift, night premium ×1.25, fairness of shift distribution | first feasible employee in list order (manual roster) |
| 🚚 **Delivery routes** | split stops across vehicles, order visits | vehicle capacity, fleet size, time windows (waiting + lateness), service time | stops in input order, split by capacity |
| 📣 **Marketing budget** | allocate budget across channels | per-channel min/max spend, exact total budget, diminishing returns `maxRevenue·(1−e^(−spend/scale))` | equal split across channels |
| 🏭 **Production planning** | allocate limited capacity across products | total capacity, initial stock, holding cost, stockout penalty, margin | capacity split in proportion to demand |

Scheduling uses a deterministic **repair operator** inside fitness, so the
reported roster is constraint-feasible whenever the instance allows it.
Delivery decoding is a giant-tour split by capacity with 2-opt route
polish. Marketing and production genomes are repaired/clamped to exact
budget/capacity. All runs are seeded and reproducible.

## Measured results on the bundled sample data (seed 42)

| Tool | Baseline | Optimised | Improvement |
|---|---|---|---|
| Shift scheduling (14 staff, 50 assignments) | cost 12,466 · 0 violations · fairness std 2.26 | cost **11,110** · 0 violations · fairness std 2.09 | **10.9% cheaper**, fairer |
| Delivery (24 stops, 4 vehicles) | 724 km · 2,255 min · 867 late-min · 5 routes | **340 km** · 1,403 min · 0 late-min · 4 routes | **53.1% less distance**, 37.8% less time |
| Marketing (8 channels, budget 100,000) | revenue 777,343 (equal split) | revenue **850,611** | **+9.4% revenue** on the same budget |
| Production (8 products, capacity 4,200) | profit 102,557 · service 80.4% | profit **123,911** · service 80.3% | **+20.8% profit** at the same service level |

These are sample-data numbers, not promises: the honest claim is the
method — import real data and the tool reports *your* saving versus
*your* current method. The delivery baseline is deliberately naive
(input order), which is exactly how many small fleets still plan routes.

## CSV formats

Download a sample from the UI, edit it, re-import. Validation errors are
reported with line numbers; quoted fields and `;` delimiters are accepted.

```csv
# employees
name,hourly_cost,max_shifts,skill,unavailable_days
Sara,34,6,senior,
Reza,31,5,junior,5|6

# stops (x,y = km from depot; windows HH:MM)
name,x,y,demand,window_start,window_end
Vanak,4,9,8,09:00,13:00

# channels
name,max_revenue,scale,min_spend,max_spend
Instagram Ads,420000,38000,3000,60000

# products
name,demand,initial_stock,price,unit_cost,holding_cost,stockout_cost
Premium Tea 500g,900,120,42,18,1.2,9
```

## Library API

```ts
import {
  optimizeSchedule, optimizeDelivery, optimizeMarketing, optimizeProduction,
  parseEmployeesCsv, scheduleToCsv, buildReportHtml,
} from "evolutionary-algorithm-lab/business";

const { data: employees, errors } = parseEmployeesCsv(csvText);
const result = optimizeSchedule(employees, { morning: 3, evening: 3, night: 2 }, { seed: 42 });
console.log(result.costSavingPercent, result.metrics.violations); // 10.9, 0
```

## Honest limits

- Single-week roster, single-depot delivery, deterministic demand and
  response curves — a planning aid, not a full ERP/MRP replacement.
- Time windows are simplified (waiting allowed, lateness penalised);
  traffic, driver breaks and multi-day routes are out of scope.
- Verify constraints and labour rules before operational use.

---

<div dir="rtl" lang="fa">

## بهینه‌سازی کسب‌وکار — نسخهٔ ۴

چهار ابزار واقعی برای شرکت‌ها روی همان موتور الگوریتم ژنتیک:
شیفت‌بندی نیروها با کمترین هزینه و بدون نقض محدودیت، مسیر تحویل با
ظرفیت خودرو و پنجرهٔ زمانی، تقسیم بودجهٔ بازاریابی بین کانال‌ها با
بازده کاهنده و برنامه‌ریزی تولید با ظرفیت محدود. شرکت دادهٔ خودش را
با CSV وارد می‌کند، صرفه‌جویی نسبت به روش دستی فعلی را می‌بیند و
نتیجه را به‌صورت CSV یا گزارش چاپی خروجی می‌گیرد. روی دادهٔ نمونه:
شیفت‌بندی ۱۰٫۹٪ ارزان‌تر، مسیر تحویل ۵۳٫۱٪ کوتاه‌تر، درآمد بازاریابی
۹٫۴٪ بیشتر و سود تولید ۲۰٫۸٪ بیشتر. همه‌چیز در مرورگر و با بذر ثابت
اجرا می‌شود و داده‌ای از دستگاه خارج نمی‌شود.

</div>
