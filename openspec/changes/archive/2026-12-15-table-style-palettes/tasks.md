# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Resolve the built-in Light, Medium and Dark table style names against the theme
  accents and tints, keeping the dxf fallback for unknown styles. Verified by:
  `src/xlsx/tables.test.ts`.
- [x] 1.2 Carry the second band colour on `SheetTable` and draw both bands in `Grid`.
  Verified by: the reader tests and `src/ui/Table.test.tsx`.
- [x] 1.3 Cover the four delta scenarios with reader and UI tests, including a custom theme.
  Verified by: `npm test`.
- [x] 1.4 Check four styled tables in a private workbook against LibreOffice. Verified by: header and row
  fills match, including the two-tone styles.
- [x] 1.5 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  merge.
