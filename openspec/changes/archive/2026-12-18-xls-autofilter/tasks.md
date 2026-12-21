# Tasks

## 1. Read the legacy AutoFilter range

- [x] 1.1 Parse the built-in `_FilterDatabase` name formula and `AUTOFILTERINFO` record in the legacy reader; verify with a reader test that a BIFF8 workbook's sheet gets the expected `autoFilters` range.
- [x] 1.2 Keep the range absent when the sheet has no `AUTOFILTERINFO` record or the name targets another sheet; verify with the same reader test.

## 2. Integration

- [x] 2.1 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.2 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
