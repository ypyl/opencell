# Draw a rotated shape at the frame its file stores (L0)

## Why

`testShapeRotationImport.xlsx` stores twelve rotated rectangles with an `<a:xfrm>`
frame inside each shape, but six of their cell anchors carry a swapped width and
height. LibreOffice draws every rectangle at the shape's own `<a:xfrm>` frame:
three parallel bars per group. OpenCell positions a top-level shape from its cell
anchor alone, so those six rectangles draw tall instead of wide, cross the others,
and carry captions across the wrong orientation.

This restores the `workbook-viewing` requirement **A shape the workbook draws is
drawn where the file puts it**: the shape draws at the frame and rotation the file
stores.

## What Changes

- When a DrawingML shape carries a rotation and its own `<a:xfrm>` offset and
  extent, read that frame as an absolute box instead of the cell anchor's corners.
- Keep unrotated shapes anchored to their rows and columns, and keep shapes inside
  a group at their group transform.
- Add a reader test asserting a rotated shape uses its own frame over a mismatched
  anchor.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Rotated shapes keep the position, size and rotation the file stores.

## Impact

- `src/xlsx/shapes.ts` and `src/xlsx/shapes.test.ts`.
- `CHANGELOG.md` gains an entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a rotated shape must
   draw at the frame the file stores, and the mismatched anchor made it draw at the
   wrong size and position.
1. **Can it be undone easily?** Yes, one condition in the shape reader.
2. **Can a machine prove it correct?** Yes: the reader test fails before the fix
   because the anchor box wins and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only internal shape placement changes.
