# Tasks

## 1. Read table auto-filters

- [x] 1.1 Parse each table part's `<autoFilter ref>` and collect table and sheet auto-filter ranges on the sheet model.
- [x] 1.2 Add reader tests for a table-defined auto-filter and multiple tables on one sheet.

## 2. Draw and apply every filter range

- [x] 2.1 Draw filter controls for every filter range's header row and columns.
- [x] 2.2 Keep an independent active filter per range and column and hide rows from each matching range.
- [x] 2.3 Add component tests for table filter controls and filtering multiple tables on one sheet.
- [x] 2.4 Add the Unreleased `CHANGELOG.md` entry.

## 3. Integration

- [x] 3.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
