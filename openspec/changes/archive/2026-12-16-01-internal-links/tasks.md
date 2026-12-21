# Tasks

## 1. Read internal links

- [x] 1.1 Add the internal-link cell field and parse `location` targets in `src/xlsx/links.ts`, validating visible sheet names and bounds after sheets are read in `src/xlsx/read.ts`; verify with reader tests for same-sheet, cross-sheet, quoted names, hidden/unknown sheets and out-of-bounds targets.
- [x] 1.2 Update `src/ui/Link.test.tsx` / reader link tests for internal targets and verify external link behavior and safe scheme filtering remain unchanged.

## 2. Follow internal links

- [x] 2.1 Add the internal-link callback and rendering branch in `src/ui/Grid.tsx`, and wire tab switching plus one-shot focus in `src/ui/ViewerBody.tsx`; add `src/ui/InternalLink.test.tsx` with all delta scenario titles and verify `npx vitest run src/ui/InternalLink.test.tsx src/ui/Link.test.tsx src/xlsx/links.test.ts`.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry and verify `bash scripts/check-change.sh`.

## 3. Integration

- [x] 3.1 Run `bash scripts/verify.sh`, review-change, and check the Summary links in the CloudWatch workbook in the browser against LibreOffice.
