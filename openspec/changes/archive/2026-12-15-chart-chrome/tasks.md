# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Install `@mantine/charts` and `recharts` and lock them. Verified by:
  `package.json` and `package-lock.json`, and the build.
- [x] 1.2 Read the series names and category labels the chart cache holds, and count only
  the value cache as values. Verified by: `src/xlsx/charts.test.ts`.
- [x] 1.3 Carry categories and names on `SheetChart`. Verified by: the reader test and the
  existing chart tests.
- [x] 1.4 Replace the hand-drawn chart marks with Mantine's line, bar and pie charts on a
  white bordered panel. Verified by the four scenario tests in
  `src/ui/ChartChrome.test.tsx`:
  - `draws a chart on a panel covering the cells behind it`
  - `draws the value axis with gridlines and tick labels`
  - `draws the category labels under the plot`
  - `draws a legend naming each series`
- [x] 1.5 Make the test setup give charts a measurable size, and update the existing chart
  tests to the new rendered output. Verified by: `npm test` and the kitchen-sink snapshot.
- [x] 1.6 Check `a private modern workbook` a chart in the browser against LibreOffice, and `a private sample workbook`
  Graphic for bar and pie. Verified by: panels, axes, gridlines, rotated category labels,
  legends and tooltips present, and no page overflow.
- [x] 1.7 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  merge.
