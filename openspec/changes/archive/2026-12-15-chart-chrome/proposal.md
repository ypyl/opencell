# Draw charts with Mantine Charts (L2)

ADR: [0006. Draw charts with Mantine Charts, not by hand](../../../adr/0006-draw-charts-with-mantine-charts.md)

## Why

Comparing `a private modern workbook` a chart in LibreOffice with this product showed what our hand-drawn
charts leave out: no white framed panel covering the cells behind them, no value axis or
gridlines, no tick labels, no category labels, no legend. The user's guidance is to use
Mantine's chart components rather than rebuild a chart library's features in SVG.

Mantine Charts ships bar, line and pie charts with axes, grid lines, labels, a legend and a
tooltip, built on Recharts. Its peer dependencies match the `@mantine/core` and
`@mantine/hooks` already installed.

## What Changes

- Charts are rendered with `@mantine/charts` (and `recharts`) instead of our hand-drawn SVG:
  line, bar and pie charts all draw on a white bordered panel that covers the cells behind
  them, with a value axis, gridlines, tick labels, category labels, a legend naming each
  series, and a tooltip.
- The chart reader also reads the series names and category labels the workbook caches, and
  stops counting a numeric category cache as values.
- The chart panel and its chrome are the same for every chart kind.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement says a chart draws its panel, axes, labels and
  legend.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and four scenarios.
- `src/model/types.ts` and `src/xlsx/charts.ts` carry the series names and categories;
  `src/ui/Grid.tsx`'s chart component becomes a thin wrapper over Mantine Charts.
- Two dependencies are added: `@mantine/charts` 9.9.1 and `recharts` 3.11.x. ADR 0001's list
  of runtime dependencies is amended by ADR 0006; its no-parser decision stands.
- `CHANGELOG.md` gains a line. Chart tests read Mantine's rendered chart rather than our marks.

## Routing

0. **Does observable behavior change?** Yes: every chart gains a panel, axes, labels, a
   legend and a tooltip.
1. **Can it be undone easily?** In one commit, with the old hand-drawn marks restored from
   history.
2. **Can a machine prove it correct?** Yes: a chart renders with a panel of its frame, tick
   labels and grid lines, one category label per category, and a legend item per named
   series.
3. **Does anything outside the change depend on it?** The stack changes: two new runtime
   dependencies enter, and ADR 0001's dependency list is amended by ADR 0006. That is why
   this is L2.

## Out of scope

- Chart titles and data labels.
- Series colours taken from the file; Mantine's palette is used.
- Logarithmic or date axes, secondary axes, area and other chart kinds.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: adr/0006-draw-charts-with-mantine-charts.md sha256:4c0cf0cc40e245da8e629b44105b65e2dbadd89677e30f5c2732da7bd2d10260
- Artifact: openspec/changes/chart-chrome/proposal.md sha256:06656fa5b9e1994b39c8d53c35ae99dc833ce0b2e39660186978b62104685981
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/chart-chrome/specs/workbook-viewing/spec.md sha256:95d15e2898d3ee49b2ceca9e306d89ed2c107461065df211d59b4b5faff5b4cb
- Artifact: openspec/changes/chart-chrome/proposal.md sha256:06656fa5b9e1994b39c8d53c35ae99dc833ce0b2e39660186978b62104685981
- Words: "(none)"
