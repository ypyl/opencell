# Tasks

## 1. Read the full xls drawing stream as vector shapes

- [x] 1.1 Accumulate `MSODRAWING` and non-TXO `CONTINUE` payloads into one sheet drawing stream and parse it once after column and row sizes are known.
- [x] 1.2 Decode shape kinds, anchors, groups, palette/system colours, line widths and captions from OfficeArt `SpContainer` records.
- [x] 1.3 Add freeform custom geometry as path commands and skip comment-note shapes and unsupported geometry with the skipped-shape count.

## 2. Render path shapes

- [x] 2.1 Add a `'path'` shape kind with path commands to the sheet model and draw it in `Grid`.

## 3. Verification and integration

- [x] 3.1 Add xls tests for an ellipse, a grouped control and a freeform path, plus a Grid path rendering test.
- [x] 3.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 3.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
