# Tasks

## 1. Stream legacy records

- [x] 1.1 Replace the legacy BIFF record array walker with an async generator and read globals/sheets from it without a record-count cap; verify with a reader test that a value kept after 500,000 records is still read.
- [x] 1.2 Keep legacy comment text continuations working as records stream, with the existing comment reader tests passing.

## 2. Integration

- [x] 2.1 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.2 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
