# Draw non-solid pattern fills (L0)

## Why

`FillWithoutColor.xlsx` styles several cells with non-solid pattern fills such
as `<patternFill patternType="lightUp"/>` (some with only a `bgColor`). OpenCell
returns `null` for every pattern type except `solid`, so those cells draw white
while LibreOffice fills them grey.

This restores the `workbook-viewing` requirement **A cell keeps the appearance
the file gives it**: a cell's fill must still draw when the file gives it a
pattern rather than a solid colour.

## What Changes

- For a non-solid, non-empty pattern fill, use its resolvable foreground colour
  as a solid approximation, or the standard silver-grey fallback when the file
  names no foreground colour (matching LibreOffice's rendering of colourless
  patterns).
- Add an appearance test for a colourless `lightUp` pattern fill.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Pattern-filled cells now keep a visible fill instead of drawing white.

## Impact

- `src/xlsx/styles.ts` and `src/xlsx/appearance.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a cell must draw
   the fill its file describes rather than silently dropping it.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: an appearance test with a
   colourless `lightUp` pattern fill fails before the fix and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xlsx fill resolution changes.
