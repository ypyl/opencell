# Tasks

## 1. The paper

- [x] 1.1 Give the sheet white paper, light gridlines and a light header band with dark
  header text. Verified by: the grid test that reads the surface colour, and the eye.
- [x] 1.2 Open the editor white with dark text. Verified by: the editing test still
  replacing a value, and the eye.
- [x] 1.3 Delete the lift for a shape's text, and the shortcut marker that named it.
  Verified by: `draws the text a shape carries` still passing, now without the lift.

## 2. Check it against the file

- [x] 2.1 Compare the five tabs of `a private sample workbook` against LibreOffice again. Verified
  by: the labels of the shapes sheets legible, the Graphic panel reading as a panel,
  and the four pictures still visible.
- [x] 2.2 Take a screenshot for the record. Verified by: it lands in the archive commit
  message.

## 3. Ship

- [x] 3.1 Add a `CHANGELOG.md` line. Verified by: it says what a reader sees.
- [x] 3.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
