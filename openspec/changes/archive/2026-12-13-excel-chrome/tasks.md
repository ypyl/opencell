# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Lift the selection

- [x] 1.1 Let the grid take its selection from the application, falling back to its own
  when none is given. Verified by: the existing grid, merge, spill and editing tests pass
  unchanged.
- [x] 1.2 Keep the editing state in the grid. Verified by:
  `replaces a cell value when the user types and presses Enter` still passes.

## 2. The bar

- [x] 2.1 Show the reference of the selected cell. Verified by:
  `shows the reference of the selected cell`.
- [x] 2.2 Show the whole value whatever the width of the cell. Verified by:
  `shows the full text of the selected cell even when the cell clips it`.
- [x] 2.3 Follow a selection moved by the keyboard. Verified by:
  `follows the selection when it moves by keyboard`.

## 3. Tabs at the bottom

- [x] 3.1 Draw the tabs after the grid in the layout. Verified by:
  `draws the sheet tabs below the sheet`.

## 4. Documents and ship

- [x] 4.1 Add a CHANGELOG entry under `## Unreleased`. Verified by: the entry says what
  a user can now read.
- [x] 4.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0 with
  the commands and their output in the archive commit.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`. Verified by:
  the run URL in the merge commit for the merged sha.

4.3 is verified after this commit, by the green run and the merge that follow it.
