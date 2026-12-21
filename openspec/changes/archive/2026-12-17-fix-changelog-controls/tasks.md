# Tasks

## 1. Repair the changelog

- [x] 1.1 Replace the form-feed and tab control characters in `CHANGELOG.md` with the literal `file_example_XLS_10.xls` and `textstat-test-matrix.xls` filenames.
- [x] 1.2 Verify no tracked text file contains C0 control characters other than tab, LF and CR.

## 2. Integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
