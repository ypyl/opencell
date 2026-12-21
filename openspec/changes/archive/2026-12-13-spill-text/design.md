# Design

## When a cell spills

Three conditions, all cheap:

- the cell holds text, not a number, a boolean or an error
- its style does not ask for wrapping
- the cells to its right, as far as the spill could reach, hold nothing

The third is a scan over a sparse map, so an empty neighbour costs one lookup and the
scan stops at the first cell that exists. It also stops at a merge anchor, because a
merged range covers its cells even when the anchor holds no value.

The scan is capped at a hundred columns. Beyond that the text has already run off the
visible sheet, and a cap keeps a pathological row from scanning sixteen thousand
times.

## How it draws

A spilling cell keeps its own box and lets its text overflow it:

```
overflow: visible
z-index: 1
span: width max-content, white-space nowrap
```

The z-index is the part that matters. Cells are siblings in one stacking context and
later siblings paint over earlier ones, so without it a filled neighbour to the right
would paint over the text that spilled onto it.

Nothing is clipped by the row container, which has no overflow of its own, and the
body pane still clips at its edge, which is what happens when text runs past the last
visible column.

## What the tests can see

jsdom has no layout, so a test cannot compare the text's width with its box. It can
read the decisions: the cell's overflow is visible and its z-index is raised for a
spilling cell, and both are absent for a cell with a neighbour holding a value, for a
number, and for a wrapped cell. That is the whole behaviour, expressed as the three
inputs it depends on.

## Not done

Numbers showing hashes when too wide, spill from a merged range, and vertical spill.
