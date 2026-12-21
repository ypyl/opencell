# Cache merges per rendered row (L0)

## Why

After replacing the grid's expanded merge Set with a range membership check,
every rendered cell and spill check scans the sheet's whole merge list. A
workbook with many merges does that scan once per drawn cell. This is a
follow-up child of the `security-limits` goal.

## What Changes

- Cache the merges that cover each row for the duration of one render, then
  test columns against that small row-specific list.
- Keep the range membership behavior identical for cells and spills.

## Routing

0. **Does observable behavior change?** No requirement moves. Merged cells are
   still detected by the same inclusive range check; only the grid work is
   reduced.
1. **Can it be undone easily?** Yes, one commit restores the direct scan.
2. **Can a machine prove it correct?** Yes, existing merge rendering tests
   cover covered cells, anchors and spills; `bash scripts/verify.sh` runs
   lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.
