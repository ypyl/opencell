# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read it

- [x] 1.1 Resolve a sheet's hyperlinks through its relationships and put the target
  on the cell. Verified by: a hand-built workbook with one external link reports it.
- [x] 1.2 Accept only `http`, `https` and `mailto`, after trimming whitespace.
  Verified by: `refuses a target with another scheme`, and a unit table of accepted
  and refused schemes.
- [x] 1.3 Ignore an entry that points at another cell rather than a target. Verified
  by: an internal reference leaves the cell plain.

## 2. Draw it

- [x] 2.1 Draw an anchor inside the cell, opening in a new tab without an opener.
  Verified by: `draws a linked cell as a link` and `opens the target in a new tab`.
- [x] 2.2 Keep the cell's styles, spilling and editing behaviour around the anchor.
  Verified by: the current suite passes.

## 3. Documents and ship

- [x] 3.1 Add a CHANGELOG entry under `## Unreleased`. Verified by: the entry says
  what a user can now do and names the scheme rule.
- [x] 3.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

3.3 is verified after this commit, by the green run and the merge that follow it.
