# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. The flag

- [x] 1.1 Set `formula` on a cell whose value came from a formula, in both readers.
  Verified by: a `.xlsx` cell with `<f>` and a legacy `FORMULA` record both report
  the flag, and a plain value cell does not.
- [x] 1.2 Keep every existing cell valid with the field absent. Verified by: the
  current suite stays green without touching the cell factories in the tests.

## 2. Selection

- [x] 2.1 Select a cell on click and draw it as selected. Verified by:
  `shows which cell is selected`.
- [x] 2.2 Move the selection with the arrow keys, clamped to the sheet. Verified
  by: `moves the selection with the arrow keys`.
- [x] 2.3 Scroll the sheet when the selection leaves the visible area. Verified
  by: `scrolls the selected cell into view`.

## 3. Editing

- [x] 3.1 Open an editor on a printable key or Enter, with the cell's own style and
  position. Verified by: a test types into a cell and reads the input's value.
- [x] 3.2 Commit on Enter and move down, on Tab and move right. Verified by:
  `replaces a cell value when the user types and presses Enter` and
  `moves to the next cell when the user presses Tab`.
- [x] 3.3 Cancel on Escape and leave the old value. Verified by:
  `keeps the old value when the user presses Escape`.
- [x] 3.4 Refuse a cell that holds a formula, and say why. Verified by:
  `refuses to edit a cell that holds a formula`.

## 4. Documents and ship

- [x] 4.1 Update the README status and add a CHANGELOG entry under `## Unreleased`,
  naming the one thing editing does not do: it is not saved. Verified by: the
  changelog says editing is in memory.
- [x] 4.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

4.3 is verified after this commit, by the green run and the merge that follow it.
