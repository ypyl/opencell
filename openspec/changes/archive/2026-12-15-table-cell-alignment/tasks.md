# Tasks

- [x] 1.1 Read horizontal and vertical alignment from dxf alignment records in
  `src/xlsx/conditional.ts`. Verified by: `src/xlsx/tables.test.ts`.
- [x] 1.2 Carry header and data alignment on `SheetTable` from the header and data dxfs.
  Verified by: the reader test naming centre data alignment and left/middle header
  alignment.
- [x] 1.3 Apply the table's alignment in `Grid` where the cell carries none of its own.
  Verified by: `src/ui/Table.test.tsx` checking the rendered cell alignment.
- [x] 1.4 Check the a table table in the browser: numbers and text in its data rows are
  centred. Verified by: the cell's computed `text-align` is `center`.
- [x] 1.5 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  merge.
