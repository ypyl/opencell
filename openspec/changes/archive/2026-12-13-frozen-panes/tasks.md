# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read the frozen counts

- [x] 1.1 Parse `<pane>` with a frozen state into a row count and a column
  count, falling back to `topLeftCell` when the splits are absent. Verified by: a
  unit test reads one of each, and ignores a pane that is not frozen.
- [x] 1.2 Clamp the counts to the sheet. Verified by: a pane that freezes more
  rows than the sheet holds leaves the sheet scrollable.
- [x] 1.3 Count the frozen sheets in the corpus. Verified by: a corpus test
  reports that `a private sample workbook` freezes nothing and the case is still read.

## 2. The pane layout

- [x] 2.1 Split the grid into a scrolling body and three pinned panes, with the
  headers split the same way. Verified by: the existing grid tests still pass, and
  a sheet with no freeze renders exactly one scrolling pane.
- [x] 2.2 Offset the virtualizer index by the frozen count when it becomes a
  sheet row or column. Verified by: a frozen sheet still draws the right cells in
  the body after scrolling, checked through the cell that carries a known value.
- [x] 2.3 Draw the frozen rows and columns without the virtualizer. Verified by:
  every frozen cell is in the page on first render.

## 3. The scenarios

- [x] 3.1 Keep a frozen first row drawn after scrolling far down. Verified by:
  `keeps frozen rows in view while scrolling down`.
- [x] 3.2 Keep a frozen first column drawn after scrolling far right. Verified
  by: `keeps frozen columns in view while scrolling right`.
- [x] 3.3 Leave a sheet with no freeze scrolling as one. Verified by:
  `scrolls the whole sheet when the file freezes nothing`.
- [x] 3.4 Keep the row header beside the frozen rows and the column header above
  the frozen columns. Verified by: a test reads the header element inside the
  frozen header strip after a scroll.

## 4. Documents and ship

- [x] 4.1 Move frozen panes from "next" to done in `README.md`, and add a
  CHANGELOG entry under `## Unreleased`. Verified by: the README no longer calls
  it the next change.
- [x] 4.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

4.3 is verified after this commit, by the green run and the merge that follow it.
