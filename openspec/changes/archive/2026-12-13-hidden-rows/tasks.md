# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read the flags

- [x] 1.1 Report a hidden row and column from `.xlsx`. Verified by: a hand-built
  sheet with `hidden="1"` on a row and a column reports both.
- [x] 1.2 Report a hidden row from a legacy `ROW` record and a hidden column from
  `COLINFO`. Verified by: a hand-built legacy sheet reports both.

## 2. Draw the rest

- [x] 2.1 Draw a hidden row at no size and skip it. Verified by:
  `keeps a hidden row out of the grid`.
- [x] 2.2 Draw a hidden column at no width and skip it. Verified by:
  `keeps a hidden column out of the grid`.
- [x] 2.3 Keep the numbers and letters of the rows and columns that remain.
  Verified by: `numbers the rows after a hidden one as the file does`.
- [x] 2.4 Keep the existing grid tests green, since every sheet now carries the
  two arrays. Verified by: `opens a sheet of a hundred thousand cells without
  drawing every cell` still passes.

## 3. Documents and ship

- [x] 3.1 Add a CHANGELOG entry under `## Unreleased`. Verified by: the entry says
  what a user no longer sees.
- [x] 3.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

3.3 is verified after this commit, by the green run and the merge that follow it.
