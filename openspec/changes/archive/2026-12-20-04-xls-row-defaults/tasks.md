# Tasks

## 1. Bound row-default painting

- [x] 1.1 Clamp the row-default column span to `columnCount`, start at zero,
  and count each newly painted cell against `LIMITS.cellsPerSheet`.
  Verify: the painting loop cannot exceed the documented cell limit.
- [x] 1.2 Add a regression test in `src/xls/read.test.ts` with a styled `ROW`
  record whose span is `0..65535`.
  Verify: `npx vitest run src/xls/read.test.ts` passes and only the sheet's
  columns are painted.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
