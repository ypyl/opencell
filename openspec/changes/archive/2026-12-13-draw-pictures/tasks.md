# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. The chain

- [x] 1.1 Follow a sheet's relationship to its drawing part, and the drawing's
  relationship to its media file. Verified by: a hand-built workbook with one
  picture reports exactly one image.
- [x] 1.2 Read a two-cell anchor and a one-cell anchor into a pixel rectangle.
  Verified by: `draws a picture at the size the file gives it`.
- [x] 1.3 Convert an image's bytes to a data URL, and skip a format the browser
  cannot draw. Verified by: `skips a picture in a format the browser cannot draw`.
- [x] 1.4 Enforce the picture count and total size limits. Verified by: a workbook
  over the count is refused with the number in the message.

## 2. Draw it

- [x] 2.1 Draw an image above the cells, in the pane its anchor falls in.
  Verified by: `draws a picture where the file anchors it`.
- [x] 2.2 Keep the existing grid, merge and freeze tests green with the new field.
  Verified by: the current suite passes unchanged.

## 3. The corpus

- [x] 3.1 Read all 84 pictures of `a picture-heavy workbook`. Verified by:
  a corpus test counts them.
- [x] 3.2 Look at that file in the browser and check the pictures sit where the
  cells say. Verified by: a screenshot, recorded in the archive commit.

## 4. Documents and ship

- [x] 4.1 Add a CHANGELOG entry under `## Unreleased`. Verified by: the entry says
  what a user now sees.
- [x] 4.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

4.3 is verified after this commit, by the green run and the merge that follow it.
