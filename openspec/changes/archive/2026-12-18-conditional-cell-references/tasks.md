# Tasks

## 1. Resolve cell-reference operands in cell-is rules

- [x] 1.1 Parse a cell-reference formula operand (with optional sheet name and absolute markers) in `operands`.
- [x] 1.2 Resolve referenced operands after all sheets are read, updating matching cells' comparison value.
- [x] 1.3 Keep literal-number and text rules unchanged.

## 2. Verification and integration

- [x] 2.1 Add reader tests for a same-sheet cell reference and a cross-sheet cell reference.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
