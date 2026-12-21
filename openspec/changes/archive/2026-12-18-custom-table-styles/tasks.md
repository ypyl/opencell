# Tasks

## 1. Read custom table style definitions

- [x] 1.1 Parse `<tableStyles><tableStyle>` elements and their `tableStyleElement` dxf references, including inner vertical/horizontal border rules.
- [x] 1.2 Use wholeTable, headerRow, stripe and totalRow dxfs when building `SheetTable` style fields and borders.

## 2. Draw the table style

- [x] 2.1 Extend table rendering to apply whole-table data fill/bold, striped row dxfs, header/total styles, outer and inner borders beneath cell styles.

## 3. Verification and integration

- [x] 3.1 Add table reading and grid rendering tests for a custom table style with fills and borders.
- [x] 3.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 3.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
