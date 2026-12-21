# A sheet draws at the zoom its file saves (L1)

## Why

A sheet remembers the zoom it was last viewed at, `sheetView/@zoomScale`, and Excel and
LibreOffice open it at that zoom. Three private workbooks all save a zoom other than 100%, and we draw all of them at 100%.

A reader who saved a sheet at 120% because it fits their screen at that size expects to see
it that way.

## What Changes

- A sheet draws its cells, pictures, charts, shapes and text at the zoom the file saves.
- A sheet that saves no zoom, or 100%, draws as it does now.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement says a sheet draws at the zoom its file saves.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and two scenarios.
- `src/model/types.ts` carries the zoom on a sheet, `src/xlsx/read.ts` reads it from the
  sheet view, `src/ui/Grid.tsx` scales sizes and font sizes by it.
- The legacy reader is not changed: no `.xls` file in the corpus saves a non-default zoom
  (recorded in `REPO-FACTS.md`).
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: a sheet saved at 120% draws larger.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a sheet that saves 120 draws a column 20%
   wider and its text larger, and a sheet that saves nothing draws as before.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/saved-zoom/specs/workbook-viewing/spec.md sha256:5e49ca89925b223d9b8da10f75aa564157287c1040e9845deed2a2e69a25d885
- Artifact: openspec/changes/saved-zoom/proposal.md sha256:71c600190a39c23180d7e9a9118a78ff29e5b6149826a2b253681eaec786100c
- Words: "(none)"
