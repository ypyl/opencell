# A turned label is not clipped to a slice (L0)

## Why

The change that turned a label at the angle the file gives it took the box it rotated from
the cell: the text span was as wide as its column. Rotating a column-wide box by 45 degrees
gives a box several times the row's height, and the cell clips it, so only a slice of the
label drew.

```
column B, 410 px wide, row 4, 113 px tall
span     410 x 18   turns into a 302 px tall box   clipped to 113 px
span     126 x 18   turns into a  102 px tall box   fits
```

LibreOffice draws the whole string; so does a spreadsheet, because the label the file asks
for is the length of the text, not the width of the column.

This is a defect against the requirement the previous change merged: the text SHALL draw at
the angle the file gives it, and a third of it was not drawn.

## What Changes

- A turned label takes the width of its own text and is centred in its cell, so the whole
  string survives the rotation.

## Routing

0. **Does observable behavior change?** It changes back to what the requirement says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: the span of a turned cell is as wide as its
   content, so its rotated box fits the row.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/ui/Grid.tsx` only. `CHANGELOG.md` gains a clause on the line that already describes
  the turn.
