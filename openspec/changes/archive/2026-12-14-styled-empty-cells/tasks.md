# Tasks

## 1. Carry the cell

- [x] 1.1 Add a sparse list of painted cells to a sheet, key to style index. Verified by:
  the type checking and the readers filling it.
- [x] 1.2 Read a cell that has a style and no value, and count it against the same limit a
  value cell is counted against. Verified by: `src/xlsx/painted.test.ts`.
- [x] 1.3 Read the two legacy records for the same cell. Verified by: the legacy reader
  test with a blank record.

## 2. Paint it

- [x] 2.1 Draw the fill and the border of a painted cell under the cells. Verified by: the
  grid test that finds the background on the cell the workbook painted.
- [x] 2.2 Keep a painted cell out of the way of everything else: no value, no spill, no
  edit target change. Verified by: long text beside a painted cell still runs over it.

## 3. Ship

- [x] 3.1 Compare the Graphic sheet of `a private sample workbook` against LibreOffice. Verified by:
  the grey panel appears.
- [x] 3.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
