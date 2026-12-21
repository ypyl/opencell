# Draw every plot kind a combined chart holds (L1)

## Why

`57362.xlsx` stores one `<c:barChart>` and one `<c:lineChart>` inside the same
`plotArea`. LibreOffice draws the blue bars and the orange line together in one
chart frame, along with their shared axes. OpenCell reads only the first chart
holder it finds, so it draws the bars and drops the line series.

## What Changes

- Read all drawn plot holders in a chart part, keeping the first as the primary
  plot and carrying additional bar/line plots as extra plot series with their own
  kind, values, names and colours.
- Render a chart with extra plots through a composite chart so bars and lines share
  one data grid, axes, panel and title.
- Add a changelog entry.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a chart that combines plot kinds now draws each kind in the
  same frame.

## Impact

- `src/model/types.ts`, `src/xlsx/charts.ts`, `src/xlsx/read.ts`, `src/ui/Grid.tsx`,
  and their tests.
- `CHANGELOG.md` gains an entry. No dependency and no package API changes.

## Routing

0. **Does observable behavior change?** Yes. A combined bar-and-line chart now
   draws both its bars and its line series instead of dropping the line plot.
1. **Can it be undone easily?** Yes. One commit stops reading extra plot holders
   and drops the composite rendering path.
2. **Can a machine prove it correct?** Yes. A reader test asserts both plot kinds
   are read from a combined chart part, and a Grid test asserts both bars and lines
   render in the same chart.
3. **Does anything outside the change depend on it?** No public package API or
   external system; the durable contract is the `workbook-viewing` spec.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/combo-chart-plots/specs/workbook-viewing/spec.md sha256:c07af03f8e0e850ba0eb957191a70e024a819cd8528ebde674cd92a1f26a752e
- Artifact: openspec/changes/combo-chart-plots/proposal.md sha256:85b8b68e207c90aa5fb15c79b48fc76be89f8407f6862601d24e9b93854de9a6
- Words: "(none)"
