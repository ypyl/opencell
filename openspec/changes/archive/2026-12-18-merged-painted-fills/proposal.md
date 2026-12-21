# Keep painted styles on merged cells (L0)

## Why

A merged range whose anchor cell has no value can still carry a style in
`Sheet.painted`. In `FillWithoutColor.xlsx` the LPH sheet uses merged ranges
with painted fills but no values; the grid's merge overlay reads its style only
from `sheet.cells`, so OpenCell drops those fills and LibreOffice's yellow, blue
and green panels disappear.

This restores the `workbook-viewing` requirement **A cell keeps the appearance
the file gives it** for merged cells, together with **A merged range draws as
one cell**.

## What Changes

- In the merge overlay of `src/ui/Grid.tsx`, use `sheet.painted` for an anchor
  cell that has no value cell, just as ordinary cells already do.
- Add a grid test where a merged range has only a painted style and assert that
  the merge element draws the painted fill.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing merged-cell and appearance requirements now agree.

## Impact

- `src/ui/Grid.tsx` and `src/ui/Painted.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a merged cell
   must show the appearance its file assigns to it.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a merged painted cell test fails
   before the fix because the merge has no background and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the grid merge rendering changes.
