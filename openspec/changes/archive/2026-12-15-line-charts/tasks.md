# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- \[x\] 1.1 Accept `c:lineChart` in the chart reader and carry its series. Verified by:
  `src/xlsx/charts.test.ts` reading a line chart's three values.
- \[x\] 1.2 Draw a line per series in the chart's frame. Verified by: `draws a line through
  each cached value` in `src/ui/Chart.test.tsx`.
- \[x\] 1.3 Rename the undrawn-kind scenario's tests from a line chart to an area chart.
  Verified by: `leaves an area chart's space empty` in both test files passing.
- \[x\] 1.4 Check a sheet of a private modern workbook in the browser against LibreOffice. Verified by: the two
  charts draw their series.
- \[x\] 1.5 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  merge.
