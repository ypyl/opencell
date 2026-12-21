# The reader can zoom the sheet in and out (L1)

## Why

The sheet now opens at the zoom its file saves, but the reader cannot change it. Excel and
LibreOffice put zoom controls in the bottom right corner of the window: a minus, the
percentage, a plus. A worksheet that is too small to read or too large to see whole is
zoomed with those two buttons, without touching the file.

## What Changes

- A small set of controls sits in the bottom right corner of the sheet: zoom out, the
  percentage in effect, zoom in.
- The buttons step through the usual spreadsheet zoom levels, from 25% to 400%, and the
  sheet redraws at the chosen zoom; the file's own zoom is where it starts.
- The chosen zoom lasts for the workbook in view and returns to each sheet's saved zoom when
  another workbook is opened.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement says the reader can zoom a sheet from the corner
  controls.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and two scenarios.
- `src/ui/Grid.tsx` takes an optional zoom override; `src/App.tsx` holds the chosen zoom and
  draws the three controls over the grid's corner.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: two buttons change the size of the sheet.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: pressing zoom in raises the percentage and the
   cell size, pressing zoom out lowers both, and the percentage shown matches the zoom drawn.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/zoom-controls/specs/workbook-viewing/spec.md sha256:da8d7e0f7ab6ac785c638f04ddaa7e705999de1446287f66f435ff47afc99019
- Artifact: openspec/changes/zoom-controls/proposal.md sha256:afe7a6d80923b8f21f55c879a8c7cde13a6862989c6756b7e97da5245ad51c69
- Words: "(none)"
