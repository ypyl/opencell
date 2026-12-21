# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Read it

- [x] 1.1 Find a `graphicFrame` in a drawing and resolve its chart part. Verified by:
  a hand-built workbook reports one chart.
- [x] 1.2 Read the cached values of every series and the plot kind. Verified by:
  `draws a bar for each cached value` reads three values.
- [x] 1.3 Keep a chart of an unknown kind out of the model. Verified by:
  `leaves a line chart's space empty`.

## 2. Draw it

- [x] 2.1 Draw bars scaled to the largest value. Verified by:
  `draws a bar for each cached value`, asserting the tallest bar.
- [x] 2.2 Draw pie slices sized by their share. Verified by:
  `draws a slice for each cached value`.
- [x] 2.3 Place the chart at its anchor with the same arithmetic as a picture.
  Verified by: the chart element's position matches the anchor.
- [x] 2.4 Keep the picture, merge, freeze and spill tests green. Verified by: the
  current suite passes.

## 3. Documents and ship

- [x] 3.1 Add a CHANGELOG entry under `## Unreleased`, naming the types that are not
  drawn. Verified by: the entry names line and area charts.
- [x] 3.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

3.3 is verified after this commit, by the green run and the merge that follow it.
