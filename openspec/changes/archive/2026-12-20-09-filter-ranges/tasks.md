# Tasks

## 1. Clamp filter ranges

- [x] 1.1 Add `clampRange` in `src/model/types.ts` and use it for XLSX sheet
  and table auto-filters, legacy filter-database ranges, and HTML table
  auto-filters.
  Verify: no reader returns an auto-filter outside the sheet dimensions.
- [x] 1.2 Add regression tests in `src/xlsx/autofilter.test.ts` and
  `src/html/read.test.ts` for ranges beyond the sheet.
  Verify: targeted tests pass with clamped ranges.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
