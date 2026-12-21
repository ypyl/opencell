# Refuse oversized merged ranges and stop expanding them in the grid (L0)

## Why

A single merged range can name the entire sheet. The XLSX reader clamps only
its end corner to the sheet dimensions, and the XLS reader does not clamp it at
all, so the grid's covered-cell set expands a tiny workbook into billions of
keys. This is the sixth child of the `security-limits` goal.

## What Changes

- Refuse a merged range whose cell area exceeds `LIMITS.cellsPerSheet`, in both
  the XLSX and XLS readers, naming the cell limit.
- Replace the grid's cell-by-cell covered Set with a range membership check
  against the sheet's merge list, so rendering cannot materialize a large set.
- Add regression tests for an oversized merged range in each format.

## Routing

0. **Does observable behavior change?** No requirement moves. The durable
   requirement "A file beyond the limits is refused, never shown in part"
   already requires refusing a file beyond the cell limit; normal merges draw
   as before.
1. **Can it be undone easily?** Yes, one commit restores the previous handling.
2. **Can a machine prove it correct?** Yes, tests in `src/xlsx/merge.test.ts`
   and `src/xls/read.test.ts` assert the cell-limit refusal, and existing
   merge UI tests cover normal rendering; `bash scripts/verify.sh` runs lint,
   build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.
