# Design

## Read

The sheet's relationships name one part per table:

```
xl/tables/table1.xml
  ref="A11:G155"                       the range, so the header is its first row
  headerRowDxfId="14"                  a dxf in xl/styles.xml
  headerRowBorderDxfId="12"
  tableBorderDxfId="13"
  tableColumn/@dataDxfId ...           per-column data styles, not drawn
  tableStyleInfo name="TableStyleMedium3" showRowStripes="1"
```

The dxfs are already parsed for conditional formatting, so the reader reuses that map of
style fragments rather than growing a second one.

## The model

One resolved table per sheet, next to the shapes and pictures:

```ts
export type SheetTable = {
  fromRow: number
  fromColumn: number
  toRow: number
  toColumn: number
  headerFill: string | null
  headerColor: string | null
  headerBold: boolean
  bandFill: string | null      // the header fill at forty percent
  banded: boolean
}
```

`bandFill` is computed in the reader from `headerFill` and `tintColor`, so the renderer
carries no arithmetic about colour.

## Paint

A cell has three sources of fill, weakest first: the sheet's paper, the table it sits in,
and its own style. The grid already knows the third, so it asks the table layer for the
first two:

```
fill = style.fill ?? tableFill(sheet.tables, row, column)
```

`tableFill` returns the header fill on the table's first row, the band on every other banded
data row, and nothing elsewhere. A table that is not banded returns its header only.

The header's font weight and colour are drawn the same way, and its bottom rule is a border
on the header cells, so a table reads as a header even where a column has no data style.

## The two shortcuts

- A band is the header's colour at forty percent. Excel picks the pair from a library of
  sixty styles; this is the relationship every built-in style uses, and it is right for the
  thirteen tables in the corpus.

Both are `shortcut:` markers with the trigger that should lift them.

## Frozen and hidden rows

A band is a function of the row number, not of the row's position on screen, so a frozen or
hidden row does not shift the bands.
