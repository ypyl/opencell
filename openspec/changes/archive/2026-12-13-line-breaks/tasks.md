# Tasks

## 1. The row

- [ ] 1.1 Grow a row when a cell's value carries a line break, whatever its style says.
  Verified by: a workbook with a break in a short row reports a taller row.
- [ ] 1.2 Count each line of a broken value separately when measuring. Verified by: two
  lines of text give a row about twice as tall as one.

## 2. The drawing

- [ ] 2.1 Draw a cell without a break and without wrapping on one line, and one with a
  break across lines. Verified by: the span's white-space differs between the two.

## 3. Ship

- [ ] 3.1 Run `bash scripts/verify.sh` and check the corpus file by eye. Verified by:
  exit 0, and the overlapping names in `a private sample workbook` separated.
- [ ] 3.2 Archive, commit, push, wait for a green run, merge with `--no-ff`.
