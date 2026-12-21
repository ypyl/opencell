# Tasks

## 1. Search matcher and viewer state

- [x] 1.1 Add `src/ui/search.ts` with a pure matcher that finds case-insensitive matches in displayed text across visible sheets and rows and columns that are not hidden, includes edited values and formatted numbers, excludes hidden content, and returns matches in sheet, row, column order; verify with `src/ui/search.test.ts` covering ordering, case, hidden rows and columns, edits and formula results.
- [x] 1.2 Expose the full in-memory edit map from `useViewerState` so search can see edits on every sheet while existing active-sheet edits keep working; verify the existing editing and highlight tests still pass with `npx vitest run src/ui/Editing.test.tsx src/ui/Highlights.test.tsx`.

## 2. Search UI, highlights and navigation

- [x] 2.1 Add separate search-match and current-match props to `Grid` that mark cells and merged anchors with `data-search-match` and `data-search-current`, draw a distinguishing style over host highlights, and leave host highlights untouched; verify with tests in `src/ui/Search.test.tsx` that host highlights and search markers coexist.
- [x] 2.2 Add the find field, match count, previous and next controls and keyboard stepping in `ViewerBody`, resetting search on a workbook change and switching sheets plus focusing and scrolling the current match; verify with `src/ui/Search.test.tsx` whose test names include every scenario title from the delta spec, run with `npx vitest run src/ui/Search.test.tsx`.
- [x] 2.3 Update `README.md` with a short note about searching inside the viewer and add an `## Unreleased` entry to `CHANGELOG.md`; verify the README describes the built-in search and `bash scripts/check-change.sh` reports the delta scenarios have tests.

## 3. Integration checks

- [x] 3.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass with the new suite included.
- [x] 3.2 Run the review-change checklist, fix any Must-fix findings, and confirm the final `git diff` contains no public prop or declaration change.
