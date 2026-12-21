# Tasks

## 1. Stop range collection early

- [x] 1.1 Check `found.length >= LIMITS.chartPoints` inside the cell scan in
  `src/xls/charts.ts:rangeCells` and throw before collecting or sorting more.
- [x] 1.2 Run the existing chart point limit test and the broader reader tests.
  Verify: `npx vitest run src/xls/read.test.ts` passes.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
