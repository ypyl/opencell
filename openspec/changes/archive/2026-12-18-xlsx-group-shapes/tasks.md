# Tasks

## 1. Expand grouped shapes

- [x] 1.1 Recursively map `<xdr:grpSp>` child transforms into absolute sheet EMU boxes.
- [x] 1.2 Carry absolute boxes through `ShapeAnchor` and resolve their grid row/column in `placeShapes` from the sheet sizes.
- [x] 1.3 Reuse shape property parsing for grouped child shapes.

## 2. Verification and integration

- [x] 2.1 Add a grouped-shape test checking child positions, sizes, kinds and fills.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
