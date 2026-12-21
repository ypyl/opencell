# Draw shapes inside DrawingML groups (L0)

## Why

`groupShape.xlsx` anchors one outer `twoCellAnchor` holding nested `<xdr:grpSp>`
groups and three child rectangles. OpenCell draws one large blue rectangle over
the group's outer anchor box and ignores the three children; LibreOffice draws
the three rectangles at their child positions.

This restores the `workbook-viewing` requirement **A shape the workbook draws is
drawn where the file puts it** for child shapes inside a group.

## What Changes

- Expand `<xdr:grpSp>` recursively, mapping each child shape's own `<a:xfrm>` box
  through the group's `chOff`/`chExt`/`off`/`ext` transform into sheet EMU.
- Carry an optional absolute EMU box on a `ShapeAnchor` and let placement locate
  its row/column from the sheet's column widths and row heights.
- Parse fill, line, preset kind, text, flip and rotation for grouped child
  shapes with the same code as top-level shapes.
- Add a grouped-shape test proving two children are returned at their mapped
  positions/sizes instead of one group box.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Grouped child shapes now draw where the file puts them.

## Impact

- `src/xlsx/shapes.ts`, `src/xlsx/read.ts` and `src/xlsx/shapes.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: every shape the
   file anchors must draw at its position and size.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a grouped-shape test fails before the
   fix with one group-box shape and passes with two mapped children after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xlsx shape reader/placement changes.
