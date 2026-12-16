/** Stage 4 (v3): guided presentation mode — auto demo with narration
 * steps (FA/EN) for showing the project to an employer/interviewer. */
export interface PresentationStep {
  mode: string;
  seconds: number;
  title: { fa: string; en: string };
  narration: { fa: string; en: string };
}
export const PRESENTATION_STEPS: PresentationStep[] = [
  { mode: "creatures", seconds: 9,
    title: { fa: "ایدهٔ اصلی", en: "The core idea" },
    narration: {
      fa: "به‌جای طراحی یک جواب کامل، جمعیتی از جواب‌های ناقص می‌سازیم و انتخاب، ترکیب و جهش نسل‌به‌نسل بهترشان می‌کند. این موجودات سرعت، استقامت و چابکی‌شان تکامل پیدا می‌کند.",
      en: "Instead of designing one complete answer, we breed a population of incomplete answers and let selection, crossover and mutation improve them generation by generation. These creatures evolve speed, stamina and agility." } },
  { mode: "tsp", seconds: 9,
    title: { fa: "مسئلهٔ واقعی: مسیر شهرها", en: "A real problem: city routes" },
    narration: {
      fa: "همان موتور، بدون تغییر، کوتاه‌ترین مسیر میان ۱۴ شهر ایران را پیدا می‌کند؛ ترکیب ترتیبی OX ترتیب شهرها را معتبر نگه می‌دارد.",
      en: "The same engine, unchanged, finds a short route through 14 Iranian cities; order crossover (OX) keeps every route a valid permutation." } },
  { mode: "race", seconds: 10,
    title: { fa: "انتخاب ابزار، نه فقط الگوریتم", en: "Choosing the tool, not just the algorithm" },
    narration: {
      fa: "مسابقهٔ الگوریتم‌ها: ژنتیک، حریصانه، تصادفی و شبیه‌سازی تبرید روی یک مسئله با بودجهٔ ارزیابی برابر. روی کوله‌پشتی حریصانه سریع به بهینه می‌رسد؛ دانستن اینکه کی GA لازم نیست هم مهندسی است.",
      en: "The algorithm race: GA, greedy, random search and simulated annealing on one problem with an equal evaluation budget. On knapsack greedy reaches the optimum fast — knowing when you do NOT need a GA is also engineering." } },
  { mode: "pareto", seconds: 10,
    title: { fa: "چند هدف هم‌زمان", en: "Several goals at once" },
    narration: {
      fa: "با NSGA-II ارزش را بیشینه و وزن و حجم را هم‌زمان کمینه می‌کنیم؛ خروجی یک جواب نیست، جبههٔ پارتوست: مجموعهٔ بهترین مصالحه‌ها.",
      en: "With NSGA-II we maximise value while minimising weight and volume at once; the output is not one answer but the Pareto front — the set of best trade-offs." } },
  { mode: "cars", seconds: 9,
    title: { fa: "تکامل ماشین مسابقه‌ای", en: "Evolving racing cars" },
    narration: {
      fa: "قدرت موتور، چسبندگی، آیرودینامیک، وزن و دنده روی یک پیست با پیچ و مستقیم تکامل پیدا می‌کند؛ شکل ماشین قهرمان از ژنومش خوانده می‌شود.",
      en: "Engine power, grip, aero, weight and gearing evolve on a circuit of corners and straights; the champion car's shape is read straight from its genome." } },
  { mode: "neuro", seconds: 9,
    title: { fa: "نوروتکامل", en: "Neuroevolution" },
    narration: {
      fa: "اینجا ژنوم وزن‌های یک شبکهٔ عصبی کوچک است که یاد می‌گیرد به‌سمت غذا هدایت شود؛ بدون دادهٔ آموزشی، فقط با انتخاب.",
      en: "Here the genome is the weights of a tiny neural net that learns to steer toward food — no training data, selection only." } },
  { mode: "creatures", seconds: 8,
    title: { fa: "جمع‌بندی مهندسی", en: "Engineering wrap-up" },
    narration: {
      fa: "موتور عمومی و تست‌شده با TypeScript، بذر ثابت و تکرارپذیر، مدل جزیره‌ای، جهش تطبیقی، بنچمارک عمومی و پکیج npm؛ همه روی GitHub با CI و دموی زنده.",
      en: "A generic, tested TypeScript engine: seeded and reproducible, island model, adaptive mutation, public benchmarks and an npm package — all on GitHub with CI and a live demo." } },
];
export const PRESENTATION_TOTAL_SECONDS =
  PRESENTATION_STEPS.reduce((a, s) => a + s.seconds, 0);
