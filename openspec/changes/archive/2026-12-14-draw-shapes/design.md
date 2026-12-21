# Design

## Where the shapes are

The drawing part the reader already opens for pictures holds them too. A shape is an
`xdr:sp` (a shape with text) or an `xdr:cxnSp` (a connector), inside an
`xdr:twoCellAnchor`, an `xdr:oneCellAnchor` or `xdr:absoluteAnchor`:

```
xdr:sp/xdr:spPr/a:xfrm          rotation, and the frame when the anchor is absolute
xdr:sp/xdr:spPr/a:prstGeom      @prst: rect, roundRect, ellipse, line, straightConnector1,
                                bentConnector3, and the hundreds it does not draw
xdr:sp/xdr:spPr/a:solidFill     a:srgbClr, or a:schemeClr with tint and shade
xdr:sp/xdr:spPr/a:gradFill      two a:gs stops, a:lin @ang
xdr:sp/xdr:spPr/a:ln            width in EMU, a fill, a:headEnd and a:tailEnd
xdr:sp/xdr:txBody               a:p paragraphs, a:r runs with a:rPr
xdr:sp/xdr:txBody/.../a:bodyPr  anchor, wrap, insets
```

Colours resolve through the theme reader that the cell styles already use, so a shape and
a cell that both say "accent 1, darker 25%" end up the same colour.

## The model

One resolved entry per shape, next to the pictures, in the same units: pixels from the
sheet's top left, a colour the renderer can use, degrees, and the text already formatted.

```ts
export type SheetShape = {
  fromRow: number
  fromColumn: number
  x: number
  y: number
  width: number
  height: number
  kind: 'rectangle' | 'ellipse' | 'line'
  round: number                 // corner radius in pixels, a roundRect only
  fill: string | null
  gradient: { from: string; to: string; angle: number } | null
  line: { color: string; width: number } | null
  head: boolean                 // an arrowhead at the start of a line
  tail: boolean                 // and at its end
  rotation: number              // degrees, clockwise
  text: {
    value: string
    size: number
    bold: boolean
    italic: boolean
    color: string
    align: 'left' | 'center' | 'right'
    wrap: boolean
  } | null
}
```

A shape the reader does not draw does not reach the list. `Sheet` carries its count
instead, `skippedShapes`, the way an undrawable picture is already carried as an image
with no source.

## The layer

One absolutely positioned `svg` over the cell panes, after the pictures in document order
so shapes cover them, with `pointer-events: none` so a click still reaches the cell.

SVG rather than divs because rotation, arrowheads and elbow paths are transforms and
paths, and because one element per pane keeps a sheet with a thousand small arrows cheap.

Each shape is placed with the offset tables the cells and pictures already use, so a shape
and the cells it covers cannot disagree. A shape anchored inside a frozen row or column
belongs to the frozen pane and does not scroll, which is the rule pictures already follow.

Inside the pane the layer is clipped by the pane's own overflow, so a shape that runs past
the visible area is cut at the edge, as Excel cuts it.

Text is drawn with `foreignObject` only when it wraps. A single line goes into `text` with
its own size, weight and colour, because that is what the file gives and it stays crisp at
any zoom.

## The ceiling, in code

Every limit is a `shortcut:` marker with the trigger that should lift it, as the contract
asks: unknown preset geometry, group transforms, effects, gradients beyond two stops,
pattern fills, and `.xls` shapes.

## Why not rasterise

A canvas pass at open time would need its own font metrics, its own text layout and a
scale factor fixed at read time, and the drawing would blur or re-run on every zoom. The
grid already computes geometry from the model, so an SVG layer reuses all of it.
