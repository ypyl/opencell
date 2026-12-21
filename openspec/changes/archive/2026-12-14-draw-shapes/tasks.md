# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired
with the test that carries its title.

## 1. Read the shapes

- [x] 1.1 Walk `xdr:sp` and `xdr:cxnSp` in the drawing part the image reader already
  opens, and resolve each to a `SheetShape`. Verified by: the reader test that counts the
  shapes of `a private sample workbook` the shapes sheet, which is 13.
- [x] 1.2 Resolve the preset geometry to rectangle, ellipse or line, and count anything
  else. Verified by: `skips a shape it cannot draw and draws the rest`.
- [x] 1.3 Resolve fill, gradient, line, width and arrowheads. Verified by:
  `draws a filled shape over the cells it covers` and `draws a line with an arrowhead at
  the end the file names`.
- [x] 1.4 Resolve the text a shape carries, with its size, weight, colour and alignment.
  Verified by: `draws the text a shape carries`.
- [x] 1.5 Place a shape with the same offset tables as a picture, honouring rotation.
  Verified by: `draws a shape at the size of the rows and columns it spans`.
- [x] 1.6 Carry the skipped count on the sheet. Verified by: `says how many shapes it
  could not draw`.

## 2. Draw the layer

- [x] 2.1 One layer over the panes, above the pictures, that the pointer passes through.
  Verified by: `draws a shape above the cells it covers`, and the existing editing test
  still committing a value through a shape.
- [x] 2.2 Placed inside the right pane so it moves and stays with its cells. Verified by:
  `moves a shape with the cells it is anchored to`.
- [x] 2.3 Told in the interface how many shapes a sheet skipped. Verified by:
  `says how many shapes it could not draw`, beside the picture notice.

## 3. Prove it beyond one file

- [x] 3.1 Add a shape and a connector to the kitchen-sink workbook, so the CI run covers
  the layer without the corpus, and update its snapshot. Verified by: the snapshot diff
  showing one rectangle, one line and the text.
- [x] 3.2 Compare the shapes sheets and the graphic sheet against LibreOffice in the browser.
  Verified by: the bars, the arrows, the month frame and the grey panel all present.
- [x] 3.3 Record in `REPO-FACTS.md` which corpus sheets prove this, and the ceiling.
  Verified by: the fact naming the sheets and the skipped kinds.

## 4. Documents and ship

- [x] 4.1 Add a `CHANGELOG.md` entry under `## Unreleased`. Verified by: it says what a
  reader can now see.
- [x] 4.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0, with
  the commands and their results in the archive commit.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
