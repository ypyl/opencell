# Older formula record opcodes still read as formulas (L0)

## Why

Some workbooks declare the BIFF8 workbook version but store formula cells under the
older BIFF formula opcodes `0x0206` and `0x0406`. The reader only recognised
`0x0006`, so `WrongFormulaRecordType.xls` lost its fourth row of formula results and
LibreOffice showed them.

This is a defect against **'Every value appears at its own row and column'** from the
workbook-viewing spec: stored formula results in these legacy records must keep their
positions and values.

## What Changes

- Read formula records with opcodes `0x0006`, `0x0206` and `0x0406` using the same
  result fields.
- Add a legacy reader test with both older formula opcodes.

## Routing

0. **Does observable behavior change?** It restores stored formula results the file
   already holds.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test and
   `WrongFormulaRecordType.xls`.
3. **Does anything outside the change depend on it?** No.
