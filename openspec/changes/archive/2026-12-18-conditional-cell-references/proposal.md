# Compare conditional rules with another cell (L1)

## Why

`conditional_formatting_cell_is.xlsx` has cell-is rules whose formula is another
cell reference (`B3` equals `B2`, `D3` equals `D2`, `F3` equals `F2`), and
`condFormat_cellis.xlsx` compares `Sheet1!A1` with `Sheet2!$A$1` and `Sheet2!$A$2`.
LibreOffice fills the matching cells; OpenCell ignores the rules because conditional
comparison operands currently accept only literal numbers and quoted text.

## What Changes

- Read a cell-reference formula operand in a cell-is comparison.
- Resolve the referenced cell's value from the same sheet or another sheet in the
  workbook, after all sheets have been read.
- Add a spec scenario for a rule comparing a cell with another cell and tests for
  same-sheet and cross-sheet references.
- Add a changelog entry.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a value-comparison rule may compare against another cell's
  value, not only a literal number or text.

## Impact

- `src/model/conditional.ts`, `src/xlsx/conditional.ts`, `src/xlsx/read.ts`, and
  their tests.
- `CHANGELOG.md` gains an entry. No dependency and no package API changes.

## Routing

0. **Does observable behavior change?** Yes. Cells matching a cell-reference
   conditional rule now receive the rule's style where they were previously plain.
1. **Can it be undone easily?** Yes. One commit removes reference-operand resolution
   and restores the previous reader behaviour.
2. **Can a machine prove it correct?** Yes. Reader tests assert a same-sheet and a
   cross-sheet cell-is rule resolve the referenced value and style matching cells.
3. **Does anything outside the change depend on it?** No public package API or
   external system; the durable contract is the `workbook-viewing` spec.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/conditional-cell-references/specs/workbook-viewing/spec.md sha256:ffaf2f2a9b8818526b7db90c2a4a01eefdf050538f2a5146a39ef597ca113612
- Artifact: openspec/changes/conditional-cell-references/proposal.md sha256:8a136d89bc6cc2c44ef403de955e39cd7eeaa0338fe1f1916771aba771150e16
- Words: "(none)"
