# Design

## The four parts a picture needs

A picture in a modern workbook is spread over four parts, and each is useless
alone:

| Part | What it gives |
|---|---|
| `xl/worksheets/_rels/sheetN.xml.rels` | the drawing part for this sheet |
| `xl/drawings/drawingN.xml` | the anchors, and which image each one holds |
| `xl/drawings/_rels/drawingN.xml.rels` | the image id to the media file |
| `xl/media/imageN.png` | the bytes |

The reader follows that chain and produces resolved pictures, so the grid needs to
know nothing about it.

## Anchors

`<xdr:twoCellAnchor>` carries a `from` and a `to` corner, each a column, a row, and
an offset inside that cell in EMU (914,400 to the inch, 9,525 to the pixel).
`<xdr:oneCellAnchor>` carries a `from` and an explicit extent.

```
x = columnX[col] + colOff / 9525
width = columnX[toCol] + toColOff / 9525 - x
```

That is the same offset table the cells use, which is why a picture lands exactly
over the cells it was placed on, including across a hidden column.

## The model

```
Sheet.images: {
  fromRow, fromColumn, toRow, toColumn,     // 1-based
  x, y, width, height,                      // pixels, already resolved
  src                                       // a data URL
}[]
```

`src` is a data URL rather than an object URL, because an object URL has a lifetime
the model would have to manage and a data URL is a resolved value like every other
field. The cost is base64 in memory, which the image limit bounds.

Only formats a browser draws are converted: png, jpeg, gif, webp, bmp and svg.
Anything else, such as the EMF that Office writes for some charts, is skipped so the
sheet still opens.

## Limits

Pictures join the existing limit rule rather than inventing one: 500 pictures and
32 MB of them, refused with the limit named. Beyond that the memory a data URL costs
is no longer a viewer's problem to solve.

## Drawing

Images render above the cells in the pane their anchor falls in, using the same
`screenX`/`screenY` arithmetic as merges, so a frozen row keeps its picture. The
element is `pointer-events: none` for now, because there is nothing to click.

## Not in this change

Charts, shapes, text boxes, legacy `.xls` pictures, cropping and rotation.
