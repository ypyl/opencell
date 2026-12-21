# A cell with a line break gets a row tall enough for it (L0)

## Why

A workbook can hold a line break inside a cell's value, which is what Alt+Enter writes.
The grid breaks the line, because its text style wraps, but the row only grows when the
*style* asks for wrapping. So a cell with a break and no wrap style draws two lines in a
one-line row and the second line lands on the next row. `a private sample workbook` has a column of
names like that, and they overlap.

This is a defect against a requirement already in the spec: wrapped text grows its row,
and text that does not wrap stays on one line. A cell whose value carries a newline was
doing neither.

## What Changes

- A cell whose value contains a line break grows its row, whether or not its style asks
  for wrapping.
- A cell without a line break and without wrapping draws on one line, as before.

No requirement moves, so the change carries `skip_specs`. It restores the two behaviours
the wrapping requirement already promises.

## Routing

0. **Does observable behavior change?** It changes back to what the spec already says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook with a newline in a cell and a
   short stored height grows the row, and one with no newline does not.
3. **Does anything outside the change depend on it?** No, so it is L0.
