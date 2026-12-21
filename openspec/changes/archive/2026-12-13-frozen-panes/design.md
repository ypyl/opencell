# Design

Change-local approach. The decision is
[ADR 0001](../../../adr/0001-own-the-file-readers.md).

## The file

`<sheetViews><sheetView><pane xSplit="1" ySplit="2" topLeftCell="B3" state="frozen"/>`.
For a frozen pane, `xSplit` is a column count and `ySplit` a row count. When a
file gives the state but no splits, `topLeftCell` is the first unfrozen cell, so
the counts are one less than its row and column.

Anything that is not `frozen` or `frozenSplit` is ignored, and the sheet scrolls
as one.

```
Sheet.frozen: { rows: number; columns: number }
```

## Why the grid needs four panes

A pinned band cannot live inside the scrolling box. Pinning with `position:
sticky` needs the element in normal flow, and every cell here is absolutely
positioned; rendering the band twice and hiding one copy is worse, because the
duplicate still costs layout and shows up in the accessibility tree.

So the grid becomes four panes over one scroll offset:

| Pane | Position | Content |
|---|---|---|
| corner | top-left, fixed | frozen rows × frozen columns |
| top | right of the corner, fixed height | frozen rows, scrolling columns translated by `-scrollLeft` |
| left | below the corner, fixed width | frozen columns, scrolling rows translated by `-scrollTop` |
| body | the rest, and the only scroller | the cells the virtualizers window |

Only the body is a scroll container. The other three are `overflow: hidden` with
their content translated, so they cannot scroll independently and cannot drift.

The row and column headers split the same way: a fixed part over the frozen
columns and rows, and a translated part over the rest, so a letter always sits
above the column it names.

## Windowed indexes

The virtualizers count only the scrollable part. Their index is offset by the
frozen count when it becomes a sheet row or column:

```
actualRow = frozenRows + index + 1
```

The frozen rows and columns are few, so they are drawn without a virtualizer.

## Merges

A merge is drawn in the pane that holds its first cell, and clipped at the pane
edge. Excel's own interface refuses to create a merge across a frozen edge, so
the only files this affects are hand-made ones, and the result is a clipped cell
rather than a wrong one.

## What does not change

Positions still come from the offset tables built from the model's sizes, so the
merge fix from the last change keeps working. Nothing measures text in the
browser.
