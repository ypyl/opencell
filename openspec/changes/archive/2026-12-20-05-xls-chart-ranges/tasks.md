# Tasks

## 1. Bound chart range resolution

- [x] 1.1 Replace the rectangular grid loops in `src/xls/charts.ts` with a
  populated-cell scan that filters by range and sorts by row, column.
  Verify: resolution work is proportional to populated cells, not range area.
- [x] 1.2 Add a regression test in `src/xls/read.test.ts` for a maximal-range
  chart with two populated cells.
  Verify: `npx vitest run src/xls/read.test.ts` passes quickly with the two
  values in order.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
