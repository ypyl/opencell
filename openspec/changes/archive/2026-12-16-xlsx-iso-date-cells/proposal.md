# ISO date cells keep their date value and format (L0)

## Why

A modern workbook can store a date cell as `t="d"` with ISO 8601 text such as
`1990-01-01`. The reader treated it as plain text, so `SimpleStrict.xlsx` showed
`1990-01-01` instead of the cell's date value and style format (`1/1/1990`), and the
underlying value was not the date serial the file represents.

This is a defect against **'Every value appears at its own row and column'** and
**'A cell keeps the appearance the file gives it'** from the workbook-viewing spec:
the cell must keep its date value and show it through its number format.

## What Changes

- Convert ISO 8601 date-only and date-time `t="d"` cell values to the workbook's date
  serial, respecting the 1900 and 1904 date systems and falling back to text for an
  unreadable value.
- Pass the date system to cell decoding and add a workbook-reader test with a date
  cell and a date number format.

## Routing

0. **Does observable behavior change?** It restores the date value and formatted
   display the cell already carries.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook-reader test and `SimpleStrict.xlsx`.
3. **Does anything outside the change depend on it?** No.
