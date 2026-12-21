# Tasks

## 1. Read and draw dxf fill/border fragments

- [x] 1.1 Fall back to patternFill bgColor in conditional dxf reading.
- [x] 1.2 Reuse the styles border-side parser for dxf borders and add border to ConditionalRule style.
- [x] 1.3 Merge the conditional border with the cell's own border in Grid rendering.

## 2. Verification and integration

- [x] 2.1 Add conditional model and grid tests for bgColor fill and dxf border rendering.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
