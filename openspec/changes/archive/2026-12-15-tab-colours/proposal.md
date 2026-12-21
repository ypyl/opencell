# A sheet tab shows the colour the file gives it (L1)

## Why

A workbook colours its sheet tabs to group them, and a reader navigates by that colour.
`a private workbook` paints its tabs cyan and green, and
LibreOffice shows that as a band on the tab strip. This product draws every tab the same.

The file states the colour on the sheet itself: `<sheetPr><tabColor rgb="FF00B050"/></sheetPr>`.
Reading it and drawing it on the tab is small, and it is the last piece of the sheet's own
identity a reader sees before opening it.

## What Changes

- A sheet tab whose file gives it a colour draws that colour on the tab strip.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement says a tab shows the colour the file gives it.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and one scenario at
  archive.
- `src/model/types.ts` carries the colour on a sheet, `src/xlsx/read.ts` reads it, and
  `src/App.tsx` draws it on the tab.
- The legacy reader is not changed: the tab colour in the older format sits in the sheet
  record and no `.xls` file in the corpus carries one. Recorded in `REPO-FACTS.md`.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: a tab that was uncoloured is coloured.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook whose sheet names a tab colour draws
   it on the tab, and a sheet that names none draws none.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/tab-colours/specs/workbook-viewing/spec.md sha256:09c97d32fbbb1980ee46b27416751c2390f488dfaac6f126b90918f22077d35b
- Artifact: openspec/changes/tab-colours/proposal.md sha256:98ec14569b445faa7fc4fcddca9c519f05b498144cd8862196d7147c54587786
- Words: "(none)"
