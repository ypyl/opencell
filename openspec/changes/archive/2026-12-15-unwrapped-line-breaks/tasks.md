# Tasks

- [x] 1.1 In `Grid`, let a cell spill when its style does not wrap and draw its
  span with `nowrap` even when the value contains a newline; keep `pre-wrap`
  and blocking spills when the style wraps.
- [x] 1.2 In the reader, grow a row for a value's newlines only when the cell's
  style asks for wrapping. Verified by: `src/ui/LineBreak.test.tsx`.
- [x] 1.3 Check row 50 of a protected sheet in the browser: one line of
  text spilling across the row, not a tall wrapped block. Verified by: the cell
  span is `nowrap` and the row height matches its neighbour.
- [x] 1.4 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive,
  commit, push, merge.
