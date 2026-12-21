# Tasks

## 1. Read auto-filter ranges

- [x] 1.1 Add the optional auto-filter range to the sheet model, parse the `autoFilter` ref in `src/xlsx/autofilter.ts` and wire it into `src/xlsx/read.ts`; verify reader tests cover valid and malformed ranges.

## 2. Filter and restore rows

- [x] 2.1 Add header filter controls in `Grid.tsx` and filter state, distinct-value options and hidden-row derivation in `ViewerBody.tsx`, resetting on sheet/workbook changes; add component tests named for all delta scenarios and verify `npx vitest run src/ui/AutoFilter.test.tsx`.
- [x] 2.2 Add the Unreleased CHANGELOG entry and verify `bash scripts/check-change.sh`.

## 3. Integration

- [x] 3.1 Run `bash scripts/verify.sh`, review-change, and check filter controls on a CloudWatch service tab in the browser.
