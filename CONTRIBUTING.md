# Contributing

```bash
npm ci
npm test          # build + 43 unit tests
npm run api       # REST API on :8787 (API_KEYS env)
npm run benchmark # seeded public benchmarks
```

- TypeScript, zero runtime dependencies — keep it that way.
- Every optimiser must be seeded/reproducible and report a saving
  versus a naive baseline.
- New tools need: core logic in `src/`, CSV parse/export, tests,
  FA/EN UI strings, and a docs row.
