# Draw snipRoundRect preset shapes (L0)

## Why

`testShapeRotationImport.xlsx` contains twelve rotated shapes using the
DrawingML `snipRoundRect` preset (a rectangle with opposite corners clipped or
rounded). OpenCell's shape geometry table does not know that preset, so all
twelve are skipped and the sheet shows the `12 shapes ... cannot be drawn`
notice while LibreOffice draws them.

This restores the `workbook-viewing` requirement **A shape the workbook draws is
drawn where the file puts it** for this common preset geometry.

## What Changes

- Map the `snipRoundRect` preset to the rectangle shape kind so its anchored
  extent, fill, rotation and text draw.
- Let a shape take fill, outline and text colour from its `<style>` references
  (`fillRef`, `lnRef`, `fontRef`) when `spPr` names none directly, and fix the
  DrawingML light/dark scheme colour index mapping.
- Add shape tests for a rotated `snipRoundRect` shape with its style references
  and assert it is read without incrementing the skipped count.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `snipRoundRect` shapes now join the drawn rectangle family instead of
being counted as skipped.

## Impact

- `src/xlsx/shapes.ts` and `src/xlsx/shapes.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a shape anchored to
   cells must be drawn at its position, size, fill, rotation and text.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a rotated `snipRoundRect` shape test
   fails as skipped before the fix and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal preset map changes.
