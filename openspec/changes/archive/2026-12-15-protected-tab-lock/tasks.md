# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Read a sheet's protection state from `sheetProtection` and carry it on `Sheet`.
  Verified by: `src/xlsx/tab.test.ts`.
- [x] 1.2 Draw a lock on a protected sheet tab and use neutral chrome instead of its tab
  colour. Verified by: the App tests, including the scenario
  `draws a lock on a protected sheet tab`.
- [x] 1.3 Check the a protected sheet tab in the browser against the LibreOffice screenshot:
  lock beside the name, neutral tab, no green fill or underline.
- [x] 1.4 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  merge.
