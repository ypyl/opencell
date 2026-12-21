# Tasks

## 1. Clamp column ranges

- [x] 1.1 Clamp `min` and `max` to 1..`LIMITS.columns` in the sheet reader's
  column-width loop before iterating.
  Verify: no loop iteration uses an unclamped coordinate; ranges outside the
  sheet are skipped.
- [x] 1.2 Add a regression test in `src/xlsx/read.test.ts` with
  `<col min="-1000000000" max="10" hidden="1"/>`.
  Verify: `npx vitest run src/xlsx/read.test.ts` passes quickly and
  `hiddenColumns` is `[1, 2, ..., 10]`.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
