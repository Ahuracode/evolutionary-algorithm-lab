# Public benchmarks — بنچمارک عمومی

Seeded, reproducible results. Re-run: `npm run benchmark:write`
(seeds 1, 7, 13, 42, 99; Node v24.22.1; generated 2026-12-16).

## Worlds (mean ± sd over 5 seeds)

| Problem | Generations | Population | Result (mean ± sd) | Min | Max | ms/run |
|---|---:|---:|---:|---:|---:|---:|
| creatures | 150 | 80 | 1.0999 ± 0 | 1.0998 | 1.1 | 12 |
| tsp-route-length | 300 | 120 | 280.0354 ± 10.4159 | 271.5308 | 292.7922 | 50 |
| text-match | 300 | 200 | 1 ± 0 | 1 | 1 | 187 |
| knapsack-value | 200 | 120 | 191.8 ± 0.4 | 191 | 192 | 44 |
| rastrigin-f | 300 | 140 | 0 ± 0 | 0 | 0 | 36 |
| image-match | 120 | 90 | 0.9098 ± 0.0058 | 0.8992 | 0.9167 | 1462 |
| neuro-fitness | 160 | 110 | 4.9096 ± 1.6615 | 3.5492 | 7.8117 | 2465 |
| car-lap-seconds | 200 | 100 | 47.9538 ± 0 | 47.9538 | 47.9538 | 17 |

Lower is better for tsp-route-length, rastrigin-f (global min 0) and
car-lap-seconds; higher is better for the rest. Knapsack best known value is 192.

## Algorithm race (knapsack, equal 12,000-evaluation budget)

| Method | Value (mean ± sd) | Min | Max |
|---|---:|---:|---:|
| ga | 191.2 ± 0.75 | 190 | 192 |
| greedy | 191 ± 0 | 191 | 191 |
| random | 179.4 ± 3.5 | 174 | 185 |
| annealing | 189.4 ± 2.87 | 185 | 192 |

## NSGA-II multi-objective knapsack

120 generations, population 120: hypervolume **5712 ± 15**,
Pareto front size mean **103.6** unique objective vectors.
