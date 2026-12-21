# Draw a numbered legend for a pie chart without cached categories (L0)

## Why

`WithThreeCharts.xlsx` and `cool14390_chart_external_ref.xlsx` carry pie charts with
cached values but no `<c:cat>` categories. LibreOffice draws a legend labelled 1?6
for the slices. OpenCell already builds slice names `1`, `2`, ? when categories are
absent, but hides the legend whenever `chart.categories` is empty, so the legend
disappears.

This restores the `workbook-viewing` requirement **A chart draws its panel, axes,
labels and legend** for pie charts without category labels.

## What Changes

- Show the pie legend whenever the pie has values, using the already generated
  numeric labels when the chart caches no categories.
- Add a Grid test asserting a category-less pie chart draws its numbered legend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Pie charts without category labels keep a legend.

## Impact

- `src/ui/Grid.tsx` and `src/ui/ChartChrome.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a pie chart must draw
   its legend when it has values.
1. **Can it be undone easily?** Yes, one attribute in the pie chart panel.
2. **Can a machine prove it correct?** Yes: the numbered pie legend test fails
   before the fix because the legend is absent and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal grid chart renderer changes.
