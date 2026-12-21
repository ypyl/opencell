# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Let the grid take a zoom override, falling back to the sheet's saved zoom.
  Verified by: the existing zoom tests passing unchanged.
- [x] 1.2 Draw the corner controls and step through zoom levels. Verified by:
  `zooms the sheet in and out from the corner controls` and `shows the zoom percentage in
  effect`.
- [x] 1.3 Keep the chosen zoom for the workbook and reset it when another opens. Verified
  by: opening a second workbook shows its own saved zoom.
- [x] 1.4 Check the corner in the browser on a real workbook.
- [x] 1.5 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  wait for green, merge.
