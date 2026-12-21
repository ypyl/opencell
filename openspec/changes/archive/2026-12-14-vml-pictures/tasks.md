# Tasks

## 1. Read the older anchor

- [x] 1.1 Follow the sheet's `vmlDrawing` relationship and read each shape that carries
  an image. Verified by: `is read so the sheet can say it was skipped, at the cell the
  file gives it`.
- [x] 1.2 Accept the relationship id in either spelling, `r:id` and `o:relid`, and an
  anchor wrapped over several lines, which is what Office writes. Verified by: the same
  test, whose fixture uses the older spelling.
- [x] 1.3 Count a shape only when it holds an image. Verified by: `is counted once per
  picture, not once per shape`.
- [x] 1.4 Leave a sheet with no VML part alone. Verified by: `leaves a sheet with no VML
  part alone`.

## 2. Say the right reason

- [x] 2.1 Word the notice so it covers both a format the browser cannot decode and a form
  the viewer does not read. Verified by: the notice on `a private sample workbook` says the file
  stores it in a form this viewer does not read.

## 3. Ship

- [x] 3.1 Run `bash scripts/verify.sh` with the corpus set. Verified by: exit 0.
- [x] 3.2 Check the Formula sheet in the browser. Verified by: the count appears.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
