# A picture is drawn where the file puts it (L1)

## Why

Workbooks carry logos, screenshots and scanned forms, and the reader silently drops
them. `a picture-heavy workbook` in the corpus is 6.5 MB of pictures anchored
over four cells; today it opens as an empty grid. A sheet that is mostly images is
unreadable without them, and the drawing layer they live in is the one charts would
need later.

## What Changes

- A picture the workbook carries is drawn at the cell the file anchors it to, at
  the size the file gives it.
- A picture whose format the browser cannot draw is skipped, and the sheet opens
  anyway with its cells intact.
- A workbook with no pictures behaves exactly as it does today.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the sheet it draws now includes the pictures the file carries.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains two requirements and three
  scenarios at archive.
- The model gains the pictures of a sheet, already resolved to a source the browser
  can draw and to a pixel rectangle.
- A new reader module for the drawing parts and their relationships.
- The grid draws them above the cells, in the same pane as the cell that anchors
  them.
- `CHANGELOG.md` gains an entry.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. A sheet that showed an empty area now
   shows the pictures the file carries.
1. **Can it be undone easily?** Yes. One commit stops drawing them.
2. **Can a machine prove it correct?** Yes. A hand-built workbook with one known
   image asserts its rectangle and its source, and the corpus file asserts all 84.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Charts, which share the drawing layer but need their own model and are a change
  of their own.
- Shapes, text boxes, smart art and form controls.
- A picture in the legacy `.xls` format, whose Escher records are a different
  problem and whose corpus files carry none.
- Rotating, cropping or re-anchoring a picture, and the "move and size with cells"
  flag, which only matters once cells can be resized.
- Editing or deleting a picture.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/draw-pictures/specs/workbook-viewing/spec.md sha256:ecc630c6227103fca8695129f6cb680bfb1f33036ffb7e036f441a3747c706e2
- Artifact: openspec/changes/draw-pictures/proposal.md sha256:fbb7178ac6f1e8982cac0a6506cd415926bcca2a7688263d2a8c4ff8dcb5f31b
- Words: "(none)"