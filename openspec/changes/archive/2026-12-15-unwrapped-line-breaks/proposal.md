# A cell without wrapping keeps a line break on one line (L0)

## Why

Cell A50 on the a protected sheet sheet of
`a private workbook` has `wrapText` off, a fixed
row height of 15.75, and a stored value containing one newline before "The
credit category...". LibreOffice draws it on one line, spilling right across
the empty row like the notes above it.

This product forces any value that contains a newline to break lines and grows
its row, so row 50 became a tall, narrow wrapped block in column A instead of a
single line.

This is a defect against a requirement the spec already makes: "A cell with
wrapping off SHALL keep its text on one line." The earlier line-break fix
treated an embedded newline as a break even when the style did not ask for
wrapping; LibreOffice treats wrapping as the switch and keeps the break only
when the cell wraps.

## What Changes

- A cell draws its text across one line and can spill right whenever its style
  does not ask for wrapping, even if its value contains a newline.
- A row grows for a newline only when the cell's style asks for wrapping.

## Routing

0. **Does observable behavior change?** Yes: an unwrapped cell with a newline
   draws on one line, as the spec already says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: grid and reader tests for a value
   with a newline under wrapping on and off.
3. **Does anything outside the change depend on it?** No; no requirement or
   decision moves.

## Out of scope

- Excel's own treatment of Alt+Enter when wrapping is off; the file and
  LibreOffice are the reference here.
