# Let users pick an allowed value for a validated cell (L1)

Goal: `workbook-interactions` — make workbook interactions that spreadsheet
apps provide work in the viewer. Child 3 of 4; after `01-internal-links` and
`02-cell-comments`; before `04-auto-filter-controls`.

## Why

Summary B2:B26 in the CloudWatch workbook restricts cells to a list of allowed
values, and LibreOffice offers that list when the cell is selected. Opencell
currently ignores the data-validation part, so the reader has no way to see or
choose the allowed values without typing one.

## What Changes

- Read inline list validations from the modern workbook part, mapping them to
  their ranges and values, including whether a blank is allowed.
- When a validated cell is selected, show a list control with its allowed
  values; choosing one updates the cell's in-memory edit.
- Keep the list absent for cells outside the validation range or on sheets and
  cells without a list validation; a formula cell still refuses edits.
- Range-reference validation formulas, other validation types and legacy
  `.xls` validations remain out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workbook-viewing`: adds the list control for cells the file restricts to
  inline allowed values, with blank allowed according to the file.

## Impact

- `src/model/types.ts`, new `src/model/validation.ts` and
  `src/xlsx/validations.ts`, `src/xlsx/read.ts`, `src/ui/ViewerBody.tsx` and
  their tests.
- `openspec/specs/workbook-viewing/spec.md` gains the validation requirement at
  archive; `CHANGELOG.md` gains an entry.
- No new dependency, no public prop or declaration change.

## Routing

0. **Does observable behavior change?** Yes: selecting a cell with a list
   validation now shows a chooser and choosing a value changes the cell.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   public API change.
2. **Can a machine prove it correct?** Yes: reader tests cover parsed ranges,
   values and allowBlank; component tests cover offering values, applying a
   choice, keeping the range scoped and optional blank choices.
3. **Does anything outside the change depend on it?** No public contract
   changes beyond the viewing behavior in
   `openspec/specs/workbook-viewing/spec.md`. The change is L1.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/03-data-validation-lists/specs/workbook-viewing/spec.md sha256:24f2266fc599e0bf71bf4375deb881f1a16b71770bf047ca3db1787ddd2cee66
- Artifact: openspec/changes/03-data-validation-lists/proposal.md sha256:92728b198250fa61c322f6eb8583f84eb64eb79bce49091fd878ce9229bf5a9d
- Words: "(none)"
