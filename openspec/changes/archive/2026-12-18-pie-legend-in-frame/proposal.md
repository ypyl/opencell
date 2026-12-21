# Keep a pie chart's legend inside its chart frame (L0)

## Why

After the numbered pie legend fix, the Mantine pie chart root still carries a
minimum height of `size + 80` for its own legend. In small chart frames that root
overflows the chart panel, whose `overflow: hidden` clips the legend below the
visible frame. `WithThreeCharts.xlsx` `Sheet2` and
`cool14390_chart_external_ref.xlsx` show the pie and title but no visible legend.

This restores the `workbook-viewing` requirement **A chart draws its panel, axes,
labels and legend**: a chart draws its legend inside its own panel.

## What Changes

- Draw the pie legend in the chart panel beside the pie instead of through the
  Mantine pie chart's oversized internal legend, so every entry stays inside the
  frame at any chart size.
- Remove the internal legend allowance from the pie size calculation and let the
  pie fill the remaining area.
- Update the numbered pie legend test to assert the rendered legend items.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The legend stays a coloured sample and label per slice, now kept inside the
chart panel.

## Impact

- `src/ui/Grid.tsx` and `src/ui/ChartChrome.test.tsx`.
- `CHANGELOG.md` gains an entry under the existing pie-legend entry or as a fix.
No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a pie legend must be
   drawn inside its chart frame and was clipped outside it.
1. **Can it be undone easily?** Yes, one commit in the pie renderer.
2. **Can a machine prove it correct?** Yes: the Grid test checks the legend items
   are rendered inside the chart panel; the browser recapture confirms visibility.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only internal chart rendering changes.
