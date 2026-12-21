# Invalid cell references fall back to position (L0)

## Why

`libreoffice/xlsx/tdf122336.xlsx`, which LibreOffice opens with 11 headers and 8 values,
opened in opencell with only 2 cells. Its worksheet writes nonstandard cell references
such as `r="1_1"` and `r="2_1"`; the reader parsed each as column 1, so every cell in a row
overwrote the previous one.

This is a defect against **Every value appears at its own row and column**: a cell whose
reference is not an A1 address must fall back to its sequential position, as LibreOffice
does, instead of overwriting column 1.

## What Changes

- Accept a cell's `r` reference for column placement only when it is an A1 address;
  otherwise place the cell in the next column in the row.
- Add a reader test for rows with `1_1`-style references.

## Routing

0. **Does observable behavior change?** It restores the values and positions from a
   workbook whose cell references are not A1 addresses.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a reader test with invalid cell references.
3. **Does anything outside the change depend on it?** No.
