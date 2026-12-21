# 0003. Draw the shapes a sheet carries, up to a stated ceiling

- Status: Amended by 0004
- Date: 2026-12-14

## Context

The drawing layer of a workbook is not decoration. In `a private sample workbook` two of the five
visible sheets are almost entirely shapes: the bars, the arrows, the month frame and the
notes of a Gantt. A third has a grey panel behind its title. The product drops all of
them, so a reader sees loose labels on an empty grid and cannot tell a deliberate
omission from a broken viewer. Two reports have already been filed on exactly that
confusion, one for a picture and one for the panel.

The drawing layer is also the most open ended part of the format. DrawingML describes
hundreds of preset geometries, 3D cameras, shadows, glows, soft edges, pattern fills,
WordArt and grouped transforms. Whatever subset is chosen, the rest has to do something,
and drawing it wrong is worse than not drawing it.

Three options:

- **Keep dropping them.** Cheapest, and it is what the product does today. The sheet is
  then not a picture of the file, and nothing tells the reader why.
- **A complete renderer.** Weeks of work on a surface that is hard to test and still
  incomplete, with the same problem as the first option for everything left out.
- **The primitives that carry the meaning.** Fills, lines, arrowheads, boxes, text and
  rotation cover the diagrams people actually build in a spreadsheet. The rest is
  skipped and counted.

## Decision

We will draw the shapes the modern format anchors to a cell, as one layer above the cells
and the pictures, in the order the file stacks them.

In scope: solid and two stop linear gradient fills; a line's colour, width and
arrowheads; rectangles, rounded rectangles, ellipses, and straight or elbow connectors;
text inside a shape, with its own size, weight, colour, alignment and wrapping; and
rotation about the shape's centre.

Out of scope, and skipped rather than approximated:

- 3D, shadows, glows, soft edges, pattern fills, and text effects
- preset geometries other than the four named above, which are skipped and counted, so a
  star never appears as a rectangle
- grouped transforms
- the legacy `.xls` drawing records, which would be a second renderer for a format this
  product already declines to write

A shape that cannot be drawn is counted on the sheet, the way a picture already is, so a
gap in a diagram always has a reason next to it.

## Consequences

- The neutral model gains one more resolved list per sheet: a shape carries pixels,
  colours, a rotation and its text, never an index into a format table. The second reader
  can fill the same list later without the grid changing.
- Text inside a shape is drawn and not edited, and is not part of the cell model. A shape
  that covers a cell hides it, which means a reader can no longer click the cell under a
  panel until the panel is moved out of the way. That is what Excel does too.
- Stacking becomes cells, then pictures, then shapes. Excel interleaves them; the common
  workbook puts shapes above both, and this order is recorded as a known limit.
- Shapes cost memory and layout work, so a sheet's count is capped like its pictures.
- The product now has a second renderer to keep true, and every new preset geometry is a
  small decision rather than a free one.

## Alternatives

- **Rasterise the drawing layer once, when the file is opened.** It would need a canvas
  renderer with its own font handling, and the text would blur when the sheet scrolls at
  a different scale. Rejected.
- **A library that renders DrawingML.** None exists for the browser outside a full office
  suite, and ADR 0001 already decided that no library parses a workbook.
- **Draw only text boxes.** They are the majority of the shapes in the corpus, but the
  Gantt needs its bars and arrows to read as a Gantt, and the panel behind a title is a
  rectangle. Half a drawing layer leaves the same confusion as none.
