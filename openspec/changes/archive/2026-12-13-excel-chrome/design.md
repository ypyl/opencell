# Design

## The selection moves up

The grid holds the selection today, which was fine while nothing else needed it. The bar
does need it, so the selection becomes the application's and the grid is told:

```
<Grid selected={selected} onSelect={setSelected} … />
```

The grid keeps its own editing state, because a draft belongs to the cell being edited.
When no selection is passed, the grid falls back to its own, so the twenty tests that
render it alone keep working.

## The bar

Two pieces in a row above the grid: a name box and a read-only value.

```
columnName(selected.column) + selected.row     // C2
```

The value is the edit if there is one, else the cell's display. The edit matters: while a
long value is being typed, the bar is the only place that can show all of it, and the
editing test then reads what it needs from the same source as a committed value.

## Tabs at the bottom

The tabs move after the grid in the same flex column. Nothing else changes: the same
`Tabs` component, the same switch behaviour, and the grid keeps the space above it
because the tab list is a fixed height.

## Not done

The bar does not write. Typing in it, a formula's own text, and the ribbon furniture a
real Excel has are separate changes.
