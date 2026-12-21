# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with the
test that carries its title.

- [x] 1.1 Add the streaming sheet-data scanner with XML entity decoding, inline strings and rich
  runs, limits and malformed-input checks. Verified by: `src/xlsx/sheet-data.test.ts`.
- [x] 1.2 Move worksheet row/cell reading to the scanner while keeping metadata on the small DOM
  shell, and yield between chunks with `AbortSignal` support. Verified by: existing reader and
  corpus tests plus the yielding test in `src/xlsx/read.test.ts`.
- [x] 1.3 Add the opening state, abort/replace handling and stale-result guard to `src/App.tsx`.
  Verified by: app tests for the opening state and the newer workbook winning.
- [x] 1.4 Check `a very large workbook` in the browser with a heartbeat: page ticks continue while the
  read runs, the opening state shows, and the sheet appears when the read completes.
- [x] 1.5 Run `bash scripts/verify.sh`, update `CHANGELOG.md` and `REPO-FACTS.md`, archive,
  commit, push, merge.
