# A line chart draws a line for each series (L1)

## Why

`a private modern workbook` carries ten line charts, and a worksheet shows two of them beside the
timings they plot. The product draws bar and pie charts and leaves every other kind out, so
both line charts draw as empty frames. A reader who opens that sheet sees tables of numbers
with two blank boxes beside them.

## What Changes

- A line chart draws a line through the values the file caches for each series, scaled into
  the frame the file gives the chart, one colour per series.
- Area, scatter and other kinds stay undrawn. The requirement that names them is restated
  under a heading that does not promise to "change nothing" and with an area chart as its
  example, because OpenSpec carries a scenario by its title and the old title named a line
  chart.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement for a line chart; the undrawn-kind requirement is
  removed and restated with an area chart as its example.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains a line-chart requirement and an
  undrawn-kind requirement whose example is an area chart; the old undrawn-kind requirement
  is removed.
- `src/model/types.ts` and `src/xlsx/charts.ts` accept a line chart, `src/ui/Grid.tsx` draws
  it. The two tests named after the old scenario are renamed to the area chart.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: a line chart that drew nothing draws lines.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a line chart with cached values draws one line
   through its points per series, and an area chart still draws nothing.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Axes, legends, titles and data labels, as with the bar and pie charts.
- Area, scatter, radar and 3D charts.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/line-charts/specs/workbook-viewing/spec.md sha256:767b6b107c9ae81af8628ad8588e65c40315c05e1360901ba14217a40915de65
- Artifact: openspec/changes/line-charts/proposal.md sha256:f677d866dce5e04c891068924d8d050a0c3025b00c46ed565d2fc9b1072327ed
- Words: "(none)"
