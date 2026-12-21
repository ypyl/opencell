# Read workbook-defined table styles (L0)

## Why

`tableStyleInnerBorders.xlsx` names `Customtablestyle` in its table style info
and defines the style's `wholeTable`, `headerRow` and stripe dxfs in
`xl/styles.xml`. OpenCell only knows the built-in `TableStyle*` names, so the
table renders with plain white cells and no header formatting while LibreOffice
draws the style's fill, bold header, outer/inner vertical and horizontal
borders, and alternating striped rows.

This restores the `workbook-viewing` requirement **A table draws its header and
its bands**: a workbook-defined table style must provide its header and band
appearance as well as the built-in styles do.

## What Changes

- Read `<tableStyles><tableStyle>` entries and their `tableStyleElement` dxf
  references from `styles.xml`.
- Apply the `wholeTable`, `headerRow`, `firstRowStripe`, `secondRowStripe` and
  `totalRow` dxfs (fill, font weight/colour/italic, outer borders, inner
  vertical and horizontal borders) when a table names that style.
- Carry the table style's borders in the table model and draw them under the
  cell's own borders in the grid.
- Add tests for custom table style reading and for rendering its header fill,
  striped rows and inner borders.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Workbook-defined table styles now draw the header and bands they name.

## Impact

- `src/model/types.ts`, `src/xlsx/styles.ts`, `src/xlsx/conditional.ts`,
  `src/xlsx/tables.ts`, `src/ui/Grid.tsx` and their tests.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a table must draw
   the header and bands its style describes, whether the style is built in or
   defined by the workbook.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a xlsx table test and grid test with
   a custom style dxf set fail before the fix and pass after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xlsx table reader and grid table fill
   change.
