# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

## 1. Read the angle

- [x] 1.1 Carry the angle on the resolved style, in the direction the file states it.
  Verified by: a workbook whose cell asks for 45 reads 45.
- [x] 1.2 Read the second range the format uses for a turn the other way, so a file that
  says 135 draws minus 45. Verified by: `draws a turned label at the angle the file gives
  it`.

## 2. Draw it

- [x] 2.1 Turn the text, not the cell, so the fill and the borders stay put. Verified by:
  `draws a turned label at the angle the file gives it`.
- [x] 2.2 Leave a cell with no angle untouched. Verified by: `draws a cell with no turn
  flat`.

## 3. Prove it on the file

- [x] 3.1 Compare the Text sheet of `a private sample workbook` against LibreOffice. Verified by: B4
  runs up the sheet at the same angle.

## 4. Ship

- [x] 4.1 Add a `CHANGELOG.md` line. Verified by: it says what a reader now sees.
- [x] 4.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
