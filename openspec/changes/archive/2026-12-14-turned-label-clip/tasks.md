# Tasks

## 1. Stop the clip

- [x] 1.1 Give a turned span the width of its content, centred in the cell. Verified by:
  `draws a turned label at the angle the file gives it`, which now also reads the width.
- [x] 1.2 Leave an unturned cell alone. Verified by: `draws a cell with no turn flat`.

## 2. Ship

- [x] 2.1 Compare against LibreOffice, Text sheet, row 4. Verified by: the whole string
  draws at 45 degrees, as LibreOffice draws it.
- [x] 2.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 2.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
