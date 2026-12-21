# Legacy font indices skip the reserved slot (L0)

## Why

BIFF8 reserves font index 4; the fifth FONT record and later take indices 5, 6, and so on.
The legacy reader stored FONT records sequentially, so styles referencing fonts at index 5
or above resolved to the next font instead. This made text in several `.xls` samples the
wrong size, weight or colour: `a legacy sample workbook`'s title, headers and labels,
`a small legacy sample`'s bold header row, `a legacy export template`'s bold column labels, and two hidden cells in `a private legacy workbook`.

## What Changes

- Insert the reserved placeholder at font index 4 when a workbook has more than four FONT
  records, so later indices line up with the file's XF font references.

## Routing

0. **Does observable behavior change?** It restores the font weight, size and colour the
   legacy file states, already promised by the cell-appearance requirement.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test with five FONT records and
   an XF referencing index 5.
3. **Does anything outside the change depend on it?** No.
