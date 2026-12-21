# Draw charts in workbook theme colours (L0)

## Why

Charts such as the line charts in `DOC.xlsx` carry no per-series colour in the
file, so spreadsheets give their series the workbook theme's accent colours. The
viewer currently uses one fixed palette, so the same chart draws in different
colours from the workbook presentation. Charts in files such as `test_excel.xlsx`
that do name series colours also ignore those colours.

This keeps the `workbook-viewing` requirements for line, bar and pie charts and
for a chart's panel, axes, labels and legend intact. Only the colours drawn for
series and slices improve.

## What Changes

- Read each chart series' own colour when the chart part names one, and otherwise
  assign the workbook theme's accent colours in series order.
- Carry the theme accent palette and series colours on the chart model, and use
  them for bars, lines and pie slices with the existing palette as fallback.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The chart drawing requirements stay as they are.

## Impact

- `src/model/types.ts`, `src/xlsx/charts.ts`, `src/xlsx/read.ts`, `src/ui/Grid.tsx`.
- Reader tests in `src/xlsx/charts.test.ts` and a component test in
  `src/ui/ChartChrome.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves. The chart
   requirements still promise the same chart, panel, axes, labels and legend;
   only the colour choice matches the workbook presentation.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: reader tests assert the theme accent
   palette and an explicit series colour are read, and a component test asserts
   the drawn chart uses the supplied colour.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal chart model gains optional colour fields.
