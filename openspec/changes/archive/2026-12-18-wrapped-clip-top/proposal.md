# Keep the first lines of overflowing wrapped text (L0)

## Why

On `IdeasExportTemplate.xls`, `Sheet1!A5` contains `Created Date` with wrapping
on in a row fixed at 17 px. The grid bottom-aligns the wrapped text block, which
is taller than the cell, so the block overflows above the cell and the first
line is clipped away; the cell shows only `Date`. LibreOffice keeps the first
line `Created` visible and clips the overflow at the bottom.

This restores the `workbook-viewing` requirement **Wrapped text wraps and its row
grows** for a cell whose row is shorter than its wrapped lines: the text begins
at the top of its own box and the remaining lines clip below, while ordinary
bottom-aligned cells that fit still sit at the bottom.

## What Changes

- Cap the wrapped text block at the cell's content height before flex alignment
  so overflow is clipped from the bottom instead of pushing the first lines
  above the cell, keeping normal bottom/middle/top alignment when the text fits.
- Add a component test asserting a short wrapped cell keeps bottom alignment
  while its text block is height-capped and clips overflow.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The wrapped-text behavior is restored for text that overflows a row.

## Impact

- `src/ui/Grid.tsx` and `src/ui/LineBreak.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: wrapped text is
   already required to wrap from its start; the grid was clipping the first
   lines instead of the overflow.
1. **Can it be undone easily?** Yes, one CSS change in one commit with no data
   or contract change.
2. **Can a machine prove it correct?** Yes: a component test asserts the wrapped
   text block is capped at the cell height while the cell keeps its bottom
   alignment, failing before the fix and passing after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the grid's text box style changes.
