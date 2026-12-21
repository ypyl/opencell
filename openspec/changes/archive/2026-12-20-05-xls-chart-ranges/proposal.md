# Resolve legacy chart ranges from populated cells (L0)

## Why

Legacy chart series ranges are resolved by walking every row and column in the
rectangle, even when the sheet holds almost no cells. A range covering one cell
in a sheet whose used bounds reach the maximum 65,536 rows and 16,384 columns
takes about a billion steps per series. This is the fifth child of the
`security-limits` goal.

## What Changes

- Resolve chart value and category ranges by walking the sheet's populated
  cells, filtering them to the range, and sorting matches in row-column order,
  instead of iterating the whole rectangle.
- Add a regression test that resolves a chart over a maximal sheet with only
  two populated cells.

## Routing

0. **Does observable behavior change?** No requirement moves. Populated cells
   in the range produce the same values in the same order; sparse sheets stop
   paying for empty grid positions.
1. **Can it be undone easily?** Yes, one commit restores the rectangular scan.
2. **Can a machine prove it correct?** Yes, a test calls `resolveXlsCharts`
   with a 65,536 x 16,384 range and asserts only the populated values return;
   `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.
