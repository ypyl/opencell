# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Read `sheetView/@showGridLines` on a sheet, defaulting to shown. Verified by:
  `src/xlsx/gridlines.test.ts`.
- [x] 1.2 Draw no default ruling on a sheet that hides it, keeping the borders the file
  sets. Verified by: `draws a sheet with hidden gridlines without them` and `keeps the
  gridlines a sheet shows`.
- [x] 1.3 Note the legacy gap in `REPO-FACTS.md`. Verified by: the fact naming `WINDOW2`.
- [x] 1.4 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  wait for green, merge.
