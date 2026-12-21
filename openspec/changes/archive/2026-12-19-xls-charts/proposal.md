# Draw legacy `.xls` charts (L0)

## Why

`SimpleChart.xls` carries a bar chart linked to its worksheet cells, but
OpenCell draws only its chart shape as a plain rectangle or skips it, leaving
the chart panel absent. Legacy line and pie charts have the same gap.

This restores the `workbook-viewing` requirements **A bar chart draws a bar for
each value it holds**, **A line chart draws a line for each series it holds**,
**A chart draws its panel, axes, labels and legend**, and **A chart of a kind
the product does not draw leaves its space empty** for legacy workbooks.

## What Changes

- Capture a legacy chart substream and its linked worksheet ranges.
- Read bar, line and pie plot kinds from the chart substream, resolving series
  values, series names and categories from the referenced cells.
- Match the chart object to its OfficeArt anchor, place the chart in the sheet
  model and stop emitting its frame as an ordinary shape.
- Leave unsupported chart kinds, such as area charts, out of the sheet model
  while drawing the rest of the sheet as before.
- Add reader tests covering a legacy bar chart and its shape/placement data.

## Routing

0. **Does observable behavior change?** No requirement moves: legacy charts
   draw the behavior the existing chart requirements already promise.
1. **Can it be undone easily?** Yes. One commit removes legacy chart parsing.
2. **Can a machine prove it correct?** Yes. The reader tests assert the chart
   kind, values, names, categories, placement and that its shape is not emitted.
3. **Does anything outside the change depend on it?** No package API or
   external system; the contract is the existing `workbook-viewing`
   requirements.
