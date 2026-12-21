# Tasks

## 1. Read list validations

- [x] 1.1 Add the list-validation model and range helper, and parse inline list rules in `src/xlsx/validations.ts`; wire them into `src/xlsx/read.ts` and verify with reader tests for ranges, values, allowBlank and ignored rules.
- [x] 1.2 Verify malformed or absent validation data leaves the sheet open with its cells intact.

## 2. Apply a chosen value

- [x] 2.1 Render the list control for the selected validated cell in `src/ui/ViewerBody.tsx`, apply choices through in-memory edits, respect allowBlank and keep the control scoped to the range; add component tests named for all delta scenarios and verify `npx vitest run src/ui/Validation.test.tsx`.
- [x] 2.2 Add the Unreleased CHANGELOG entry and verify `bash scripts/check-change.sh`.

## 3. Integration

- [x] 3.1 Run `bash scripts/verify.sh`, review-change, and pick a value for Summary B2 in the CloudWatch workbook in the browser.
