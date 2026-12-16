# Algorithm notes — یادداشت الگوریتم‌ها

## The seven worlds

| World | Genome | Fitness | Operators |
|---|---|---|---|
| Creature race | speed/stamina/agility/size/hue | race score with balance & synergy | uniform XO, Gaussian mut. |
| Iranian cities TSP | permutation of 14 cities | 1000 / route length | order crossover (OX), swap mut. |
| Text evolution | character string | matching letters | uniform XO, letter mut. |
| Knapsack | bitmask of 24 items | value − 8×overweight penalty | uniform XO, bit-flip |
| Rastrigin landscape | point (x, y) | −f(x, y), global min 0 at origin | blend XO, Gaussian mut. |
| Image evolution | 26 translucent ellipses | 1 − mean hue error vs target scene | per-blob XO, jitter mut. |
| Neuroevolution | 44 weights of a 4-6-2 tanh net | food eaten ×2 − distance to next | uniform XO, Gaussian mut. |

## Selection & survival

Tournament (size k) or roulette-wheel selection inside each island;
elitism copies the top genomes unchanged, so best fitness is monotonic
within an island. Migration and adaptive mutation counter premature
convergence — try the *Islands* or *Adaptive* preset on Rastrigin and
watch the diversity line.

## Benchmark (seed 42, 200 generations)

```
creatures   best=1.1000  (8893 gen/s)
tsp         best=3.4154  (3873 gen/s)
text        best=1.0000  (1441 gen/s)
knapsack    best=191     (3740 gen/s)
rastrigin   best=0.0000  (7211 gen/s)
image       best=0.9012  (78 gen/s)
neuro       best=3.6398  (68 gen/s)
```

Reproduce with `npm run benchmark`.

## یادداشت فارسی

هفت دنیا: مسابقهٔ موجودات، مسیر شهرهای ایران، تکامل متن، کوله‌پشتی
۲۴ قلمی با جریمهٔ اضافه‌وزن، چشم‌انداز راسترین با کمینهٔ سراسری صفر،
تکامل تصویر با ۲۶ بیضی نیمه‌شفاف به‌سوی صحنهٔ هدف، و نوروتکامل شبکهٔ
عصبی کوچک ۴-۶-۲ که به‌سمت غذا هدایت می‌شود. انتخاب مسابقه‌ای یا رولت
داخل هر جزیره انجام می‌شود و نخبه‌گرایی بهترین برازندگی را یکنوا نگه
می‌دارد؛ مهاجرت و جهش تطبیقی جلوی همگرایی زودرس را می‌گیرند.
