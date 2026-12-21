# Tasks

Each task names how completion is verified. The new scenario in the delta spec is paired
with the test that carries its title.

- [x] 1.1 Wrap the tabs in Mantine's `Scroller` inside the tab list. Verified by:
  `keeps the sheet tabs on one line when they do not all fit`.
- [x] 1.2 Keep the tab names and colour bars unchanged. Verified by: the existing tab tests
  and the workbook with coloured tabs.
- [x] 1.3 Check a private workbook in the browser: thirteen tabs, one row, scroll
  controls. Verified by: a screenshot.
- [x] 1.4 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  wait for green, merge.
