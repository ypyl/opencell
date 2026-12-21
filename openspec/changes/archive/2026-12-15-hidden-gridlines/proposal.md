# A sheet that hides its gridlines draws without them (L1)

## Why

A sheet can switch its gridlines off, usually because its author drew a form or a diagram
with borders and boxes instead. `a private sample workbook` does this on two of its sheets. We always
draw the grid, so a form that was designed to look like a page gets a spreadsheet's ruling
through it.

## What Changes

- A sheet whose view hides the gridlines draws its cells without the grey ruling; a sheet
  that leaves them on draws them as now.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement says a sheet draws gridlines only when its file asks
  for them.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and two scenarios.
- `src/model/types.ts` carries the flag on a sheet, `src/xlsx/read.ts` reads it from the
  sheet view, `src/ui/Grid.tsx` skips its default cell ruling when it is off.
- The legacy reader is not changed: no `.xls` file in the corpus hides its gridlines, and
  the fact is recorded in `REPO-FACTS.md`.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: a sheet draws without gridlines.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a cell on a sheet that hides them draws no
   gridline, one that does not keeps it.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/hidden-gridlines/specs/workbook-viewing/spec.md sha256:2f109027c77e3a2b3f3cecbacb1ea7a96ee2065e29171fc40545ba1c3390ba8d
- Artifact: openspec/changes/hidden-gridlines/proposal.md sha256:e28011fdceeec5b42978878ac063f0b85f2af025d1cee98dc40cabe28c14ff67
- Words: "(none)"
