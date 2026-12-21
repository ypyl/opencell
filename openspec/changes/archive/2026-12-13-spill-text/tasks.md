# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. The decision

- [x] 1.1 Decide per cell whether it spills: text, unwrapped, and nothing to its
  right until the cap or the edge. Verified by: a unit-level test through the grid
  for a cell with empty neighbours and one with a value beside it.
- [x] 1.2 Stop the scan at a merge anchor and at the column limit. Verified by: a
  merge beside a long text clips it, and a row of empty cells does not scan forever.
- [x] 1.3 Leave numbers, booleans and errors alone. Verified by:
  `leaves a number in its own cell`.

## 2. Draw it

- [x] 2.1 Let a spilling cell overflow and raise it above its neighbours. Verified
  by: `runs a long text over the empty cells beside it`.
- [x] 2.2 Clip at the first cell that holds something. Verified by:
  `stops at the first cell that holds something`.
- [x] 2.3 Rename the wrapping test whose scenario is replaced, so the durable spec
  and the suite agree. Verified by: `bash scripts/check-change.sh` reports no
  scenario without a test.
- [x] 2.4 Keep the merge, freeze, hidden-column and editing tests green. Verified
  by: the current suite passes.

## 3. Documents and ship

- [x] 3.1 Add a CHANGELOG entry under `## Unreleased`. Verified by: the entry says
  what a user now sees.
- [x] 3.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

3.3 is verified after this commit, by the green run and the merge that follow it.
