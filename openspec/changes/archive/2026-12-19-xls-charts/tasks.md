# Tasks

## 1. Parse legacy chart substreams

- [x] 1.1 Capture nested BIFF8 chart substreams and their `OBJ` chart object id.
- [x] 1.2 Read series, linked data ranges and bar, line or pie plot kinds.
- [x] 1.3 Resolve linked ranges to series values, series names and categories.

## 2. Place charts in the sheet model

- [x] 2.1 Match chart object ids to their OfficeArt anchors and place charts.
- [x] 2.2 Skip chart frames when emitting shapes.
- [x] 2.3 Add reader tests for bar chart placement and line, pie and area plot kinds.

## 3. Verification and integration

- [x] 3.1 Add the Unreleased `CHANGELOG.md` entry.
- [x] 3.2 Run `bash scripts/verify.sh` and confirm all tests, lint and build pass.
