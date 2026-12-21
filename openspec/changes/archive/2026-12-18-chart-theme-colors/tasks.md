# Tasks

## 1. Read chart colours

- [x] 1.1 Read each series' explicit colour from the chart part and fall back to the workbook theme's accent palette; verify with a reader test using a chart with explicit and default series.
- [x] 1.2 Carry the palette and series colours on the chart model; verify with a reader test that reads a chart carrying a workbook theme.

## 2. Draw with the chart colours

- [x] 2.1 Use the series colours for bars and lines and the theme palette for pie slices, keeping the existing palette as fallback; verify with a component test that the drawn series uses its supplied colour.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
