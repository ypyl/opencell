# Honour a workbook's custom indexed colour palette (L0)

## Why

`customIndexedColors.xlsx` defines its own 64-entry `<colors><indexedColors>`
palette in `styles.xml` and styles cell A1 with `indexed="61"` plus font
`indexed="18"`. The custom palette makes those light grey and blue; OpenCell's
`resolveColor` always reads its fixed legacy `INDEXED` table, so A1 draws maroon
and its indexed font is wrong.

This restores the `workbook-viewing` requirement **A cell keeps the appearance
the file gives it**: a colour the file names by index must use the palette the
file carries.

## What Changes

- Read `<colors><indexedColors>` from the styles part into a palette of resolved
  colours, treating the eight-digit entries as opaque colours the way spreadsheet
  files write them.
- Let `resolveColor` accept that optional workbook palette and fall back to the
  built-in legacy palette only for entries the file does not define.
- Pass the palette through the style and conditional-format fragment readers so
  cell fills, fonts, borders and dxf colours all resolve custom indices.
- Add an appearance test for a custom indexed fill and font and a theme unit
  test for the custom palette lookup.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Indexed colours now resolve against the file's palette first.

## Impact

- `src/xlsx/theme.ts`, `src/xlsx/styles.ts`, `src/xlsx/conditional.ts` and
  their tests.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a cell must use
   the appearance the file's palette assigns to its indexed colours.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a style test with custom indexed
   colours fails before the fix and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal colour resolver and xlsx readers change.
