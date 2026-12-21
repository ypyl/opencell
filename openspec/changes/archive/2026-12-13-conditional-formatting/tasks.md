# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read the rules

- [x] 1.1 Read the `dxfs` a rule points at into a resolved style fragment. Verified
  by: a rule with a red fill reports that fill.
- [x] 1.2 Read a `cellIs` rule with its operator and value. Verified by:
  `styles a cell whose value is above the rule's threshold`.
- [x] 1.3 Read `containsText`, `beginsWith` and `endsWith`. Verified by:
  `styles a cell that contains the rule's text`.
- [x] 1.4 Read a colour scale and its two ends from the values in the range. Verified
  by: `gives the lowest value the scale's first colour`.
- [x] 1.5 Ignore a rule type the product does not draw. Verified by:
  `leaves a cell alone under a rule it cannot read`.

## 2. Draw them

- [x] 2.1 Ask the rules about a cell as it draws, and let a match override the cell's
  own fill and colour. Verified by: `leaves a cell whose value does not satisfy the
  rule unchanged` and the two scale scenarios.
- [x] 2.2 Interpolate a three-stop scale through its middle. Verified by:
  `gives a value between them a shade between the two`.
- [x] 2.3 Keep the existing appearance, spill, merge and freeze tests green. Verified
  by: the current suite passes.

## 3. Documents and ship

- [x] 3.1 Add a CHANGELOG entry under `## Unreleased`, naming what is not drawn.
  Verified by: the entry names data bars and formula rules as missing.
- [x] 3.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

3.3 is verified after this commit, by the green run and the merge that follow it.
