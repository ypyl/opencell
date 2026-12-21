# A cell with a style and no value still paints (L0)

## Why

Both readers drop a cell that carries a style and no value, because the model keeps only
cells that hold something. A workbook uses those cells for exactly the things that are
painted and not written: the band behind a heading, the box around an empty range, the
highlight a report alternates rows with. None of it draws.

The grey panel behind the title of `a private sample workbook` Graphic is that, and it is what I
wrongly called a shape when ADR 0003 was written:

```
xl/worksheets/sheet2.xml   88 cells with a style and no value
our model                  none of them
LibreOffice                a grey panel from A1 to F6
```

This is a defect against requirements the spec already makes: a cell draws the fill and
the border the file gives it, and the grid draws the sheet the file describes.

## What Changes

- A cell that carries a style and no value paints its fill and its border.
- Both readers carry such a cell in a sparse list of their own, so it does not become a
  value, does not block long text from running over it, and does not enter the cell count
  a workbook is measured by.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says: a painted
   range with no text in it draws.
1. **Can it be undone easily?** Yes, one commit, nothing stored.
2. **Can a machine prove it correct?** Yes: a workbook with a styled empty cell draws its
   fill, and a neighbour's long text still runs over it.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/model/types.ts` gains the sparse list on a sheet.
- `src/xlsx/read.ts` fills it from a cell with a style and no value, and `src/xls/read.ts`
  from the two records the legacy format writes for the same cell.
- `src/ui/Grid.tsx` paints it under the cells.
- No dependency. ADR 0003's context is not rewritten; `REPO-FACTS.md` already carries the
  correction and this change makes the panel appear.
