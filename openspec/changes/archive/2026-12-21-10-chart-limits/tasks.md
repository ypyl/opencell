# Tasks

## 1. Bound chart data

- [x] 1.1 Add `chartSeries: 100` and `chartPoints: 10_000` to `LIMITS`.
- [x] 1.2 Enforce both limits in `src/xlsx/charts.ts` and `src/xls/charts.ts`,
  and replace the spread in `src/ui/Grid.tsx` with a loop.
  Verify: chart series and point counts are refused with named limits and the
  chart render path uses no spread arguments.
- [x] 1.3 Add regression tests in `src/xlsx/charts.test.ts` and
  `src/xls/read.test.ts`.
  Verify: targeted tests pass and reject oversized chart data.
- [x] 1.4 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
