# Tasks

- [x] 1.1 Add a StrictMode regression test for a search match on another sheet with frozen
  panes; verify it fails with scrollTop 0 before the fix. Verified by:
  `src/ui/Search.test.tsx`.
- [x] 1.2 Reapply the focused cell reveal when the grid's scroll position has moved after the
  virtualizer settles. Verified by: `src/ui/Search.test.tsx` and the existing grid tests.
- [x] 1.3 Check a workbook with frozen columns and a header row in the browser: search, move to
  the second match, and confirm it is scrolled into view and highlighted as current.
- [x] 1.4 Add the Unreleased `CHANGELOG.md` line and run `bash scripts/verify.sh`.
