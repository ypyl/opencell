# Design

Change-local approach.

## The edit lives beside the workbook

The parsed sheet is a copy of the file and stays immutable. An edit is an overlay:

```
edits: Map<"row:column", string>   // the text the user typed, per sheet
```

The grid asks the overlay first and the sheet second. That keeps the change small:
no cell is rewritten, no style is lost, and removing the overlay is the undo.

When more than one sheet can be edited, the application keys the overlay by sheet
name. Nothing in the overlay is persisted.

## One new field on the cell

A cell gains `formula?: boolean`, set by each reader when the value came from a
formula record rather than a stored value. The editor refuses those cells, because
the product cannot recalculate and a value that disagrees with its formula is worse
than no edit at all.

An optional field keeps every existing cell building valid.

## Where the editor sits

The editor is an absolutely positioned input at the level of the whole grid, not
inside a pane. Its position is computed from the same offset tables the cells use,
with the scroll subtracted only for the part of the sheet that scrolls:

```
left = HEADER_WIDTH + columnX[column] - (column > frozenColumns ? scrollLeft : 0)
top  = HEADER_HEIGHT + rowY[row]  - (row > frozenRows    ? scrollTop  : 0)
```

That single expression covers all four panes, including a selection that sits in a
frozen row and a scrolling column at once.

## Keys

| Key | Not editing | Editing |
|---|---|---|
| arrows | move the selection | move the caret |
| a printable character | start an edit with that character | type it |
| Enter | start an edit | commit, move down |
| Tab | move right | commit, move right |
| Escape | nothing | cancel |

The viewport is focusable, so the grid receives the keys without a global listener.

## Scrolling into view

When the selection moves, the grid sets `scrollTop` or `scrollLeft` only when the
cell falls outside the visible area, by the smallest amount that brings it back.
That is enough for the arrow keys and it leaves the scroll position alone otherwise.

## What this does not do

No save, no recalculation, no undo, no multi-cell selection, no clipboard, and no
number parsing: the cell shows exactly the text the user typed.
