# Pictures and shapes stack in file drawing order (L1)

## Why

`picture-and-shape-same-size.xlsx` anchors a blue rectangle shape and a transparent
PNG wordmark to the same box, with the picture listed after the shape. LibreOffice
draws the picture over the shape, so the wordmark is visible. OpenCell always draws
all pictures below all shapes, so the blue rectangle hides the wordmark even though
the file stacks the picture later.

The two drawing readers also discard the shared order of anchors: pictures, shapes
and legacy OfficeArt containers are placed in separate lists, and the grid paints
those lists in fixed layers.

## What Changes

- Record each picture's and shape's drawing order as both readers walk the file's
  drawing objects (xlsx drawing anchors, xlsx legacy VML, and xls OfficeArt shapes).
- Paint pictures and shapes together in that order on the sheet, so a later drawing
  in the file covers an earlier one.
- Keep charts above ordinary drawings and keep legacy form controls above the
  undrawn/shape underlays they cover, as today.
- Add a changelog entry.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the shape stacking rule now covers shapes and pictures together
  in the order the file lists them.

## Impact

- `src/model/types.ts`, `src/xlsx/images.ts`, `src/xlsx/shapes.ts`, `src/xlsx/read.ts`,
  `src/xls/read.ts` and `src/ui/Grid.tsx`, plus tests.
- `CHANGELOG.md` gains an entry. No dependency is added and no package API changes.

## Routing

0. **Does observable behavior change?** Yes. A picture listed after a shape now draws
   over it, and a shape listed after a picture draws over it.
1. **Can it be undone easily?** Yes. One commit restores the fixed image/shape
   layering.
2. **Can a machine prove it correct?** Yes. Reader tests assert the recorded order,
   and grid tests assert the DOM paint order of overlapping pictures and shapes in
   both directions.
3. **Does anything outside the change depend on it?** No. The durable contract is the
   `workbook-viewing` spec; the model change is internal to the viewer.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/drawing-stack-order/specs/workbook-viewing/spec.md sha256:b42fc25d3fe0003bf77ddf174cd27ed19ca9eb41cad2a45092f227628f071f6c
- Artifact: openspec/changes/drawing-stack-order/proposal.md sha256:1934f7a9899a4bc4c92758305880c67789a94663185a80c884107c3f4394b210
- Words: "(none)"
