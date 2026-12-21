# Design

Change-local approach. The decision is
[ADR 0001](../../../adr/0001-own-the-file-readers.md).

## What the model gains

```
Sheet.merges: { r1, c1, r2, c2 }[]   // corners, 1-based, inclusive
```

Built once in the reader, from `<mergeCells><mergeCell ref="A1:C2"/>`. A ref with
a single cell is dropped, because it changes nothing, and a ref outside the sheet
is clamped to the last row and column the limits allow.

The cell inside a merge still exists in the sparse map: only the first cell
carries a value, and the reader keeps whatever the file holds. Suppressing them
is the grid's job, so the model stays a faithful copy of the file.

## Why the grid stops using the virtualizer's offsets

A merge can start above and to the left of the visible window. The virtualizer
only reports positions for the items it renders, so a spanning element anchored
outside the window would have no position to draw at.

So the grid computes two offset tables from the sizes the model already resolved:

```
xOffsets[1] = 0, xOffsets[c + 1] = xOffsets[c] + columnWidths[c]
yOffsets[1] = 0, yOffsets[r + 1] = yOffsets[r] + rowHeights[r]
```

Every cell and every merge is positioned from these, and the virtualizers are
used only for which rows and columns to draw. The two can no longer disagree,
which they could when one used `estimateSize` and the other a merged span.

## Drawing

Two passes over the same window:

1. Rows as containers, as today, skipping any cell a merge covers.
2. A merge layer above them, holding one element per merge that intersects the
   window, positioned at its top-left corner with the summed width and height of
   its columns and rows.

The layer sits after the rows in the DOM so its background and borders paint over
the grid lines underneath. A merge partly outside the window simply draws at a
negative offset and is clipped, which is what makes the third scenario work.

## Cost

Merges are tens per sheet, so the layer is cheap. The offset tables are one array
per sheet of the same length as the widths and heights the model already holds,
which is 16,384 and the row count at worst.

## Not in this change

Frozen panes, hidden rows and columns, and text spilling into an empty neighbour.
