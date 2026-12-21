# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read the merges

- [x] 1.1 Parse `<mergeCells>` into corners, dropping a single-cell merge and
  clamping a range to the sheet. Verified by: a unit test reads two merges from a
  hand-built sheet and one from a ref that names a single cell is absent.
- [x] 1.2 Keep the covered cells in the sparse map and the merge list beside it.
  Verified by: the first cell still carries its value and the covered cells are
  still present in the model.
- [x] 1.3 Count the merges in the corpus. Verified by: `a private modern workbook` reports 17
  merges and `a private sample workbook` reports its own count, both read through
  `OPENCELL_FIXTURES`.

## 2. Position from the model

- [x] 2.1 Compute the column and row offset tables from the resolved sizes.
  Verified by: a test asserts the offset of column 3 equals the width of columns
  1 and 2, on a sheet with two different widths.
- [x] 2.2 Position every cell from the tables instead of the virtualizer's
  estimate, and keep the existing grid tests green. Verified by:
  `opens a sheet of a hundred thousand cells without drawing every cell` and
  `keeps the row and column headers in view while scrolling`.

## 3. Draw the merges

- [x] 3.1 Skip a cell a merge covers. Verified by:
  `draws a merged range as one cell showing its first value` counts one element
  where four cells used to be.
- [x] 3.2 Draw the merge at its corner with the summed width and height.
  Verified by: the same test reads the element's width and height.
- [x] 3.3 Keep a merge drawing when its first row is above the window. Verified
  by: `keeps showing a merged range while its first cell is out of view`.
- [x] 3.4 Keep the neighbours of a merge in place. Verified by:
  `draws the cells around a merged range at their own place`.

## 4. Documents and ship

- [x] 4.1 Remove the merged-range line from the README out-of-scope text and add
  a CHANGELOG entry under `## Unreleased`. Verified by: neither still says merged
  ranges are missing.
- [x] 4.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

4.3 is verified after this commit, by the green run and the merge that follow it.
