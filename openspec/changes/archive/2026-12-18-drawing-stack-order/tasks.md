# Tasks

## 1. Record drawing order in readers

- [x] 1.1 Add a drawing-order field to pictures and shapes and populate it in the xlsx drawing, xlsx legacy VML and xls OfficeArt readers.
- [x] 1.2 Keep xls form controls above ordinary drawings and keep charts above drawings.

## 2. Paint pictures and shapes in shared order

- [x] 2.1 Render pictures and shapes from one order-sorted sequence on the same layer in `Grid`.

## 3. Verification and integration

- [x] 3.1 Add reader tests for recorded order and grid tests proving a later picture covers an earlier shape and a later shape covers an earlier picture.
- [x] 3.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 3.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
