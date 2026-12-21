# Tasks

## 1. Resolve all colour-scale stop kinds

- [x] 1.1 Accept `percent` stops as min/max range fractions and evaluate simple `formula` stops against the sheet's cell values.
- [x] 1.2 Compute `percentile` stops with spreadsheet percentile rank and skip a scale only when fewer than two stops resolve.

## 2. Verification and integration

- [x] 2.1 Add conditional reader tests for percent, formula and non-uniform percentile stops.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
