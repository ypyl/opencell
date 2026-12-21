# Space accounting currency formats across the cell (L0)

## Why

Accounting formats such as `_("$"* #,##0.00_)` use a fill token to spread the
currency symbol to the left edge of the cell and the amount to the right edge.
The viewer drops the fill token and draws the formatted text together such as
`$2,000.00`, so exported reports such as `test_excel.xlsx` do not keep their
accounting column alignment.

This restores the `workbook-viewing` requirement **A number shows the way the
file formats it**: the format describes where the currency symbol and the
amount sit in the cell, not only their text.

## What Changes

- Keep an accounting format's fill point alongside the display text, so the
  text before the fill and the text after the fill can be drawn at opposite
  edges of the cell.
- Draw accounting cells with those two parts spread across the cell width,
  while leaving the value, search text and edited-cell behavior unchanged.
- Leave other number formats unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The number formatting requirement stays as it is and is restored for the
fill spacing an accounting format describes.

## Impact

- `src/number/format.ts`, `src/model/types.ts`, `src/xlsx/read.ts`,
  `src/ui/Grid.tsx`.
- `src/number/format.test.ts`, `src/xlsx/appearance.test.ts`, and a new
  `src/ui/Accounting.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: the existing
   requirement already promises the number as the file's format describes; the
   fill spacing was being dropped.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: formatter tests assert the two
   accounting sides, a reader test asserts the cell carries them, and a
   component test asserts the grid draws them spread across the cell.
3. **Does anything outside the change depend on it?** No public package API or
   external system; the cell model gains an optional field for the two sides.
