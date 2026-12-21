# Show cell comments in the viewer (L1)

Goal: `workbook-interactions` — make workbook interactions that spreadsheet
apps provide work in the viewer. Child 2 of 4; after `01-internal-links`;
before `03-data-validation-lists` and `04-auto-filter-controls`.

## Why

A cell can carry a note explaining its value, such as the source note on A1 of
the Summary tab in the CloudWatch workbook. LibreOffice marks the cell and
shows the note on hover; opencell drops the comments part entirely.

## What Changes

- Read modern `.xlsx` comments (`comments*.xml` and its relationships) into the
  sheet model with each comment's text and author.
- Mark a cell carrying a comment with a visible indicator whose hover/focus
  text includes the note and author; leave the cell's value and style intact.
- Ignore a missing or unreadable comments part and still open the sheet.
- Legacy `.xls` notes and HTML exports remain out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workbook-viewing`: adds cell comment indicators and their readable note
  text, plus tolerating an unreadable comments part.

## Impact

- `src/model/types.ts`, new `src/xlsx/comments.ts`, `src/xlsx/read.ts`,
  `src/ui/Grid.tsx` and their tests.
- `openspec/specs/workbook-viewing/spec.md` gains the comment requirement at
  archive; `CHANGELOG.md` gains an entry.
- No new dependency, no public prop or declaration change.

## Routing

0. **Does observable behavior change?** Yes: commented cells gain a note
   marker and expose the note text/author.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   public API change.
2. **Can a machine prove it correct?** Yes: reader tests parse comments and
   ignore malformed parts; component tests assert the marker and readable
   note text on commented cells.
3. **Does anything outside the change depend on it?** No public contract
   changes beyond the viewing behavior in
   `openspec/specs/workbook-viewing/spec.md`. The change is L1.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/02-cell-comments/specs/workbook-viewing/spec.md sha256:82c73cb5e5d4b092b3fc7f77e78b0e8288e6a7933754f4843212b8b95e36d247
- Artifact: openspec/changes/02-cell-comments/proposal.md sha256:4dd41caae27ff5f3b7c2d3611be8bfd9e336685c31dc2cceaaea69a9e67d4e79
- Words: "(none)"
