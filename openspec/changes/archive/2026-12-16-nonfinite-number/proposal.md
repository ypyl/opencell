# Non-finite numbers do not crash the formatter (L0)

## Why

The public corpus sweep hit `TypeError: Cannot read properties of undefined
(reading 'slice')` on `apache-poi/spreadsheet/15228.xls` and
`apache-poi/spreadsheet/53433.xls`. Both files open in LibreOffice; the crash is in
`formatDate` when a stored number is NaN or infinite and the cell's format is a date.

This is a defect against **Every value appears at its own row and column**: a value the
product cannot format must show the value it stores, not abort the workbook read.

## What Changes

- Return the stored number as text from `formatValue` when the number is not finite,
  instead of letting it reach date or numeric formatting.
- Add formatter and legacy-reader tests for a non-finite number with a date format.

## Routing

0. **Does observable behavior change?** It restores opening a workbook whose value is NaN
   or infinite instead of crashing while formatting it.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: formatter and `.xls` reader tests cover a
   non-finite number in a date-formatted cell.
3. **Does anything outside the change depend on it?** No.
