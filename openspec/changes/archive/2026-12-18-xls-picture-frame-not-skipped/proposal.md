# Do not count legacy picture-frame shapes as skipped shapes (L0)

## Why

In a legacy drawing stream every anchored picture is an OfficeArt shape of type
75 (`PictureFrame`) whose `pib` property points at the workbook BStore. The
picture reader draws it through `Sheet.images`, but the new shape reader also
visited that `SpContainer`, did not recognise type 75, and added it to
`skippedShapes`. Workbooks with pictures such as `SimpleWithImages.xls`,
`49423.xls` and `15556.xls` therefore show a false notice that dozens of shapes
could not be drawn even though all their pictures are already drawn.

This restores the `workbook-viewing` requirement **A shape the workbook draws is
drawn where the file puts it** and the notice rule that only genuinely skipped
shapes are counted.

## What Changes

- Ignore OfficeArt `PictureFrame` (shape type 75) containers in the xls shape
  reader; the picture reader owns them.
- Add a legacy shape test asserting a picture-frame container produces no shape
  and no skipped-shape count.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Picture frames continue to draw as pictures without a false shape notice.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: picture frames
   belong to the picture path and must not produce a skipped-shape count.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a type-75 shape test fails before the
   fix with `skippedShapes === 1` and passes with zero.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xls shape reader changes.
