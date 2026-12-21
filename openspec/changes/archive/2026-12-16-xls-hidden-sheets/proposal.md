# Legacy hidden sheets stay out of the sheet list (L0)

## Why

Legacy `.xls` workbooks marked a sheet hidden in their BOUNDSHEET record, but the reader
returned `hidden: false` for every sheet. The interface therefore listed hidden sheets
that LibreOffice omits, including `15228.xls`, `45761.xls`, `46250.xls`,
`TwoSheetsOneHidden.xls` and `not.xls`.

This restores **'The sheets are listed and can be switched'** from the workbook-viewing
spec: the list omits a hidden sheet. No requirement moves.

## What Changes

- Carry the hidden flag parsed from each legacy BOUNDSHEET record onto its sheet.
- Add a legacy reader test with a hidden sheet.

## Routing

0. **Does observable behavior change?** It restores the existing promise to omit a
   hidden sheet from the list.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test and the corpus files.
3. **Does anything outside the change depend on it?** No.
