# Rotate shape text with its shape (L0)

## Why

In `testShapeRotationImport.xlsx`, blue shapes carry captions such as `jobbra 44` in
white text. LibreOffice rotates the caption with the shape; OpenCell renders the
shape's text after its rotation transform, so the text stays horizontal at the
top-left of the unrotated box. In this file the white caption falls outside the blue
fill onto the white grid and is invisible.

This restores the `workbook-viewing` requirement **A shape the workbook draws is
drawn where the file puts it** for the text of a rotated shape.

## What Changes

- Render a shape's text inside the shape's rotation group so text rotates with the
  shape and remains positioned over its fill.
- Add a shape rendering test asserting a rotated shape's text shares its rotation
  transform.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Text on a rotated shape now rotates with the shape.

## Impact

- `src/ui/Grid.tsx` and `src/ui/Shape.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a rotated shape's text
   must draw with the shape's text and rotation.
1. **Can it be undone easily?** Yes, one commit moves the text node.
2. **Can a machine prove it correct?** Yes: a Grid test fails before the fix because
   the text is outside the rotated group and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal grid shape renderer changes.
