# A cell without a vertical alignment sits at the bottom (L0)

## Why

A cell that names no vertical alignment takes the spreadsheet default, which is the bottom
of its row. We centred it. On a normal row the difference is a pixel; on a tall row it
moves the text to the middle of the cell.

`a private sample workbook`, Text sheet, row 4 is 113 pixels tall and holds the file's own three-way
example: C4 "a noted cell" has no alignment and sits at the bottom in LibreOffice, D4 says
top, E4 says middle. We drew C4 in the middle, like E4.

This is a defect against the requirement that a cell draws the alignment the file gives it,
whose default is the bottom.

## What Changes

- A cell with no vertical alignment sits at the bottom; a cell that names top, middle or
  bottom draws that.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a tall cell with no alignment aligns its text to
   the bottom, and one that says middle aligns it to the middle.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- One expression in `src/ui/Grid.tsx` and one test.
