# Tasks

## 1. Resolve conditional references per cell

- [x] 1.1 Record row/column absolute flags when reading conditional cell references.
- [x] 1.2 Resolve relative references against each covered cell's offset and evaluate the per-cell value.

## 2. Verification and integration

- [x] 2.1 Add a reader test for a relative reference across multiple rule ranges.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm all tests, lint and build pass.
