# Tasks

## 1. Validate anchors

- [x] 1.1 Validate and bound row/column values and offsets in
  `src/xlsx/drawing.ts:corner` and `src/xlsx/charts.ts:corner` using
  `LIMITS.columns` and `LIMITS.rows`.
  Verify: an invalid anchor returns `null` and its caller skips it.
- [x] 1.2 Add regression tests in `src/xlsx/images.test.ts` and
  `src/xlsx/charts.test.ts` for an anchor column of `1000000000`.
  Verify: targeted tests pass and the sheet opens with no picture or chart.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
