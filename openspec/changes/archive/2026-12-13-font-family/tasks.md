# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read it

- [x] 1.1 Read the family from `styles.xml` into the resolved style, and keep null
  when the font names none. Verified by: a hand-built workbook with a named font
  reports it, and a style without one reports null.
- [x] 1.2 Read the family from a legacy `FONT` record. Verified by: a hand-built
  legacy workbook reports the name it was given.
- [x] 1.3 Keep the interning, so two cells in one font share one style. Verified
  by: the existing interning test still passes with the new field.

## 2. Draw it

- [x] 2.1 Apply the family with a fallback beside it. Verified by:
  `draws a cell in the font the file names`.
- [x] 2.2 Leave the family alone when the file names none. Verified by: a cell
  without a family carries no inline family.
- [x] 2.3 Keep the existing appearance, merge and freeze tests green. Verified by:
  the current suite passes.

## 3. Documents and ship

- [x] 3.1 Add a CHANGELOG entry under `## Unreleased`. Verified by: the entry says
  what a user now sees.
- [x] 3.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

3.3 is verified after this commit, by the green run and the merge that follow it.
