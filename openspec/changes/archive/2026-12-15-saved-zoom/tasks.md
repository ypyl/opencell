# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Read `sheetView/@zoomScale` on a sheet, defaulting to 100 and clamped to the
  range a file can state. Verified by: `src/xlsx/zoom.test.ts`.
- [x] 1.2 Scale the grid's column widths, row heights, text sizes, pictures, charts and
  shapes by the zoom. Verified by: `draws a sheet at the zoom its file saves` and `draws a
  sheet that saves no zoom at full size`.
- [x] 1.3 Fix the rich-text run's font size, which was written as ``px`` without a number.
- [x] 1.4 Note the legacy gap in `REPO-FACTS.md`, add a `CHANGELOG.md` line, run
  `bash scripts/verify.sh`, archive, commit, push, wait for green, merge.
