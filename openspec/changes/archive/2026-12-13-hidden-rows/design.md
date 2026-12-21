# Design

## The model

```
Sheet.hiddenRows: number[]       // 1-based row numbers
Sheet.hiddenColumns: number[]    // 1-based column numbers
```

Plain arrays, because a hidden row is rare and the grid only needs membership while
it draws a window of about forty rows.

## The grid

A hidden row is drawn at no size and skipped, which makes the offsets collapse on
their own: `columnX` already sums the widths, so a hidden column of width zero
leaves every later column exactly where the file puts it, with no index mapping
anywhere.

The row header and the row number come from the row's own number, so hiding row 2
leaves 1, 3, 4 in the headers, and the cells of row 3 sit where row 2 would have
been. That is what Excel does and what a reader expects: the gap is the evidence.

## The two formats

- `.xlsx`: `hidden="1"` on a `<row>` or a `<col>`.
- `.xls`: the `fDyZero` bit on a `ROW` record, and the `fHidden` bit on `COLINFO`.

Both are single bits that the readers already look at for other reasons, so this is
a reporting change rather than new parsing.

## What is not done

There is no way to unhide a row, no filter state, and no outline grouping. A merge
whose first cell is hidden draws at the position of the hidden row, which is
acceptable because the row itself takes no space.
