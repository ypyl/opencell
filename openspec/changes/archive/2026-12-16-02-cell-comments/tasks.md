# Tasks

## 1. Read comments

- [x] 1.1 Add the optional comment map to the sheet model and a tolerant `src/xlsx/comments.ts` reader for comment authors, text and cell references; wire it into `src/xlsx/read.ts`.
- [x] 1.2 Add reader tests covering comment text/author, quoted/absolute refs, missing comments part and malformed comments XML; verify `npx vitest run src/xlsx/comments.test.ts`.

## 2. Show comments

- [x] 2.1 Render a focusable/hoverable note indicator with the text and author in `src/ui/Grid.tsx`; add component tests named for the delta scenarios and verify `npx vitest run src/ui/Comments.test.tsx`.
- [x] 2.2 Add the Unreleased CHANGELOG entry and verify `bash scripts/check-change.sh`.

## 3. Integration

- [x] 3.1 Run `bash scripts/verify.sh`, review-change, and confirm the Summary A1 note appears in the CloudWatch workbook in the browser.
