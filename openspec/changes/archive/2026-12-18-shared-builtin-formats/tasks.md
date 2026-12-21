# Tasks

## 1. Share the built-in formats

- [x] 1.1 Export one built-in number-format lookup from `src/number/format.ts` containing every built-in code from the xlsx table.
- [x] 1.2 Use that lookup in `src/xlsx/styles.ts` and `src/xls/read.ts` and remove the duplicate tables.

## 2. Verification and integration

- [x] 2.1 Add a legacy reader test for built-in format 14 asserting a `m/d/yyyy` date display.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
