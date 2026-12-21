# Auto-filter controls show and filter a sheet's rows (L1)

Goal: `workbook-interactions` — make workbook interactions that spreadsheet
apps provide work in the viewer. Child 4 of 4; after `01-internal-links`,
`02-cell-comments` and `03-data-validation-lists`.

## Why

Fourteen tabs in the CloudWatch workbook define an auto-filter range, and
LibreOffice gives each header cell in that range a filter dropdown. Opencell
draws those headers as plain text, so a reader cannot tell which columns can
be filtered or hide rows by a column's value.

## What Changes

- Read an auto-filter range from a modern workbook sheet.
- Mark each header cell of the range with a filter control and list the
  distinct values in that column's data rows.
- Choosing a value hides the data rows whose cell in that column does not
  equal the choice; choosing All restores every row. The header row and rows
  outside the range stay visible.
- A sheet without an auto-filter, or an invalid range, draws unchanged; legacy
  `.xls` filters and pre-saved filter criteria remain out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workbook-viewing`: adds auto-filter header controls, value choices and row
  filtering.

## Impact

- `src/model/types.ts`, new `src/xlsx/autofilter.ts`, `src/xlsx/read.ts`,
  `src/ui/Grid.tsx`, `src/ui/ViewerBody.tsx` and their tests.
- `openspec/specs/workbook-viewing/spec.md` gains the auto-filter requirement
  at archive; `CHANGELOG.md` gains an entry.
- No new dependency, no public prop or declaration change.

## Routing

0. **Does observable behavior change?** Yes: filtered headers show a control
   and choosing a value hides non-matching data rows.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   public API change.
2. **Can a machine prove it correct?** Yes: reader tests parse ranges and
   ignore invalid ones; component tests cover the control, value choices,
   hiding rows, restoring All and staying outside the range.
3. **Does anything outside the change depend on it?** No public contract
   changes beyond the viewing behavior in
   `openspec/specs/workbook-viewing/spec.md`. The change is L1.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/04-auto-filter-controls/specs/workbook-viewing/spec.md sha256:bdc91ff4697cb794c541ef926896f67b5a545742621cac2ea00bafcb97ac8b13
- Artifact: openspec/changes/04-auto-filter-controls/proposal.md sha256:59312aacf2beaacc06857b615fcfb3e27599968bef1277af3e9c23bba46596cd
- Words: "(none)"
