# An empty cell value is left empty (L0)

## Why

`56702.xlsx` stores 25 numeric cells with an empty `<v></v>` element. The reader
converted the empty text with `Number('')`, which yields zero, so 25 empty cells
appeared as `0` where LibreOffice shows nothing.

This is a defect against **'shows nothing in a cell the file leaves empty'** from the
workbook-viewing spec: an empty stored value must not become a zero.

## What Changes

- Treat a modern cell whose value text is empty as having no value, except that a
  cached formula text result stays an empty string cell.
- Add a workbook-reader test with empty numeric cells.

## Routing

0. **Does observable behavior change?** It restores empty cells that the file leaves
   empty.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook-reader test and `56702.xlsx`.
3. **Does anything outside the change depend on it?** No.
