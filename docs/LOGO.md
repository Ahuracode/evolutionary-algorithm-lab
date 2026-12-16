# 🎓 Logo Evolution v7 — تکامل لوگو با کیفیت ـ تنوع

Live: **https://ahuracode.github.io/evolutionary-algorithm-lab/?mode=logo**

## چرا نسخهٔ قبلی شبیه هم بود؟ / Why v6 converged

در v6 همهٔ افراد با یک چیدمان مرکزی رندر می‌شدند و یک تابع برازندگی
تک‌هدفه داشتند؛ پس انتخاب طبیعی به یک نقطهٔ بهینه می‌رسید و شش نامزد
نهایی عملاً نسخه‌های نزدیک همان لوگو بودند. اندازه‌گیری ادراکی شیت قبلی:
میانگین فاصلهٔ aHash فقط **1.53/64** و dHash فقط **1.80/64**.

v6 used one centred renderer and one scalar optimum, so selection
converged to near-clones (mean aHash distance 1.53/64, dHash 1.80/64).

## الگوریتم v7 / The v7 algorithm

- **ژنوم ۳۵ژنی**: ژن‌های قبلی کتاب، مسیر، کلاه، گوشی و رنگ، به‌علاوهٔ
  `layout`، گونهٔ قطب‌نما، فضای منفی، سبک حلقه، تراکم لورل، غلبهٔ
  موتیف، سبک مسیر، سبک گوشی، حالت رنگ و مقیاس ترکیب‌بندی.
- **پنج جزیره و گونه‌زایی**: نشان مرکزی، مسیر قطری، نشان دایره‌ای،
  خط مینیمال و هندسی تخت جدا تکامل پیدا می‌کنند؛ جفت‌گیری داخل گونه
  است و مهاجرت نادر، مهاجر را با چیدمان جزیرهٔ میزبان سازگار می‌کند.
- **انتخاب پارتو** میان چهار هدف: سادگی، تطابق با الگوی مرجع، تازگی و
  خوانایی/برند؛ با مرتب‌سازی نامغلوب و فاصلهٔ ازدحام.
- **اشتراک برازندگی (fitness sharing)**: افراد شبیه به هم پاداش را
  تقسیم می‌کنند، پس یک نیچ شلوغ نمی‌تواند همهٔ جمعیت را بگیرد.
- **آرشیو تازگی**: بردار ویژگی ۱۸بعدی هر لوگو با جمعیت، آرشیو و شش
  نامزد v6 مقایسه می‌شود؛ شباهت به شیت قبلی جریمهٔ صریح دارد.
- **یادگیری الگو**: ویژگی‌های ۱۳ تصویر مرجع (رنگ و تقارن و شعاعی‌بودن
  اندازه‌گیری‌شده از برش لوگوها؛ میانگین سرمه‌ای ۰٫۴۳۹، طلایی ۰٫۰۷۴،
  فیروزه‌ای ۰٫۲۱۷، تقارن ۰٫۹۲۵) با حضور عناصر و ترکیب‌بندی کدگذاری
  دستی ترکیب شده‌اند. فقط سبک یاد گرفته می‌شود، هیچ نشان مرجعی کپی نمی‌شود.
- **انتخاب انسانی**: در دمو روی نامزدهای دلخواه کلیک کنید و
  «زادگیری از انتخاب‌های من» را بزنید؛ پیش‌تنظیم خانوادهٔ الگو هم هست.

The same mechanisms in English: 35-gene genome, five layout islands with
speciation, Pareto selection (simplicity / pattern match / novelty /
readability), fitness sharing, a novelty archive seeded with the v6
shortlist, 18-d reference style features, and human-in-the-loop breeding.

Brand constraints stay structural: graduation cap + open book + rising
path + stethoscope, navy family colours, and no gene for text, a shield
or a heartbeat line.

## اجرای نهایی / Final seeded run

سه بذر (42, 7, 2026)، هرکدام جمعیت ۱۸۰ و ۱۸۰ نسل، شیت‌هایشان ادغام و
با انتخاب maximin به ۱۲ نامزد متمایز رسید:

- بهترین برازندگی کیفیت: **0.837** (میانگین بهترین‌های اولیه 0.728)
- میانگین فاصلهٔ زوجی ویژگی/ژنوم: **0.430**، کمینه: **0.265**
- آنتروپی چیدمان: **0.987** از ۱ (۲ تا ۳ نامزد از هر پنج خانواده)
- میانگین فاصله از نامزدهای v6: **0.372**، کمینه: **0.266**
- فاصلهٔ ادراکی شش نامزد برتر: aHash میانگین **10.47/64** و dHash
  میانگین **17.47/64** — در برابر 1.53 و 1.80 در نسخهٔ قبلی

Three seeds (42, 7, 2026) × population 180 × 180 generations, merged by
maximin selection into 12 candidates (2–3 per layout family, layout
entropy 0.987, mean pairwise distance 0.430, min 0.265). Perceptual
distance of the top six rose from aHash 1.53/dHash 1.80 (v6) to
**aHash 10.47/dHash 17.47** (v7).

Candidates, sheet and full report:
[`docs/logo-candidates/`](logo-candidates/) (`candidate-1..12.svg/png`,
`candidates-sheet.svg/png`, `report.json`).

Reproduce:

```bash
npm run build
node scripts/evolve-logo.mjs docs/logo-candidates 42 180 180
```

## Honest limits / محدودیت صادقانه

برازندگی، سادگی و خوانایی و تطابق سبکی و تازگی را می‌سنجد، نه سلیقهٔ
انسانی. نامزد انتخابی قبل از استفادهٔ نهایی پولیش برداری، بررسی شباهت
علامت تجاری و تست در اندازهٔ آواتار و فاوآیکون می‌خواهد. دو تصویر از
۱۳ مرجع تکراری بودند و اسکرین‌شات‌ها متن زیر لوگو داشتند؛ خروجی طبق
بریف بدون متن ماند.

Fitness measures simplicity, readability, style match and novelty — not
human taste. Polish the chosen mark as vector art, check trademark
similarity, and test at avatar/favicon sizes before rollout.
