# Tasks

## 1. Bound merged ranges

- [x] 1.1 Reject merged ranges whose area exceeds `LIMITS.cellsPerSheet` in
  `src/xlsx/read.ts:readMerges` and `src/xls/read.ts:MERGEDCELLS`.
  Verify: both formats call `overLimit('cell', LIMITS.cellsPerSheet)`.
- [x] 1.2 Replace the grid's `covered` Set with a range membership check in
  `src/ui/Grid.tsx`.
  Verify: rendering uses `sheet.merges.some(...)` and never builds a per-cell
  merge set.
- [x] 1.3 Add oversized-merge regression tests in `src/xlsx/merge.test.ts` and
  `src/xls/read.test.ts`.
  Verify: targeted tests pass and reject with the cell-limit message.
- [x] 1.4 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
