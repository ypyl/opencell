# Tasks

## 1. The default

- [x] 1.1 Take `defaultColWidth`, else `baseColWidth`, else 8.43 characters of the workbook
  font. Verified by: `falls back to the default width for a column the file does not size`.
- [x] 1.2 Keep the sizes the file states. Verified by: `draws a column at the width the file
  gives it`.

## 2. The consequence for pictures

- [x] 2.1 A picture across two default columns draws 128 pixels wide. Verified by:
  `draws a picture at the size the file gives it`.

## 3. Ship

- [x] 3.1 Compare the photo workbook in the app against the file's own numbers. Verified by:
  a default column of 64 pixels.
- [x] 3.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
