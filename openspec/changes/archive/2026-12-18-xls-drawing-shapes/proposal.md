# Draw legacy xls vector shapes and grouped form controls (L0)

## Why

The legacy reader only turns OfficeArt pictures into `Sheet.images`; it leaves
`Sheet.shapes` empty. `DrawingAndComments.xls` loses its blue ellipse and
freeform scribble lines, `tdf170285_controlsInGroupShape.xls` loses its two
grouped grey form-control panels, and `pictureOrder.xls` loses its frame and
control objects. The full sheet drawing stream is also split across multiple
`MSODRAWING` and `CONTINUE` records interleaved with `OBJ`/`TXO`, so parsing each
drawing record alone sees only fragments of the Escher tree.

This restores the `workbook-viewing` requirements **A legacy workbook opens
like a modern one** and **A shape the workbook draws is drawn where the file
puts it** for legacy vector shapes, grouped controls and freeform outlines.

## What Changes

- Collect all `MSODRAWING` and non-text `CONTINUE` fragments of a sheet into one
  Escher drawing stream; stop treating text `CONTINUE` records as drawing data.
- Read OfficeArt shapes in that stream:
  - rectangles, rounded rectangles, ellipses and lines;
  - grouped shapes through their group `Spgr` child coordinate space and
    `ChildAnchor` rectangles;
  - legacy form-control host shapes and text boxes, with colour from the
    workbook palette or system index and caption text from the object's `TXO`;
  - freeform custom-geometry shapes as an SVG path from their vertex and
    segment arrays.
- Skip OfficeArt shapes that belong to cell notes (comments), and skip
  unsupported geometry with a counted notice.
- Add a `'path'` shape kind with path commands to the internal sheet model and
  render it in `Grid` next to the existing rectangle, ellipse and line shapes.
- Add tests for an xls ellipse, a grouped control and a custom path.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Legacy shapes now draw where the file anchors them.

## Impact

- `src/xls/read.ts`, `src/xls/read.test.ts`, `src/model/types.ts`,
  `src/ui/Grid.tsx` and a shape rendering test.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: shapes a legacy
   workbook anchors must draw where the file puts them.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: xls ellipse, grouped-control and
   path tests fail before the change and pass after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; the internal model adds one shape kind for rendering.
