# Tasks

## 1. Read VML controls and respect hidden DrawingML shapes

- [x] 1.1 Add a helper that reads VML form-control shapes from a sheet's legacy VML part with anchor, fill, line and text.
- [x] 1.2 Call it from `readShapes` even when the sheet has no DrawingML drawing, appending controls after DrawingML shapes.
- [x] 1.3 Skip DrawingML shapes marked hidden without incrementing the skipped count.

## 2. Verification and integration

- [x] 2.1 Add tests for a VML button shape and a hidden DrawingML shape.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
