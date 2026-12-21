# Tasks

## 1. The conversion

- [x] 1.1 Add `src/model/metrics.ts` with the zero width of a family and the pixel
  conversion for a character count. Verified by: a unit test on the two numbers.
- [x] 1.2 Take the workbook's default font from the style table. Verified by: the styles
  test that names a default font.
- [x] 1.3 Use it for a sized column, for the default width, and for the legacy reader's
  column records. Verified by: the column of a Verdana workbook measured in pixels.

## 2. Prove it

- [x] 2.1 A workbook whose default font is Verdana 10 and whose column asks for 22.75
  draws it 187 px. Verified by: `src/xlsx/width.test.ts`.
- [x] 2.2 The same column in a workbook that names no font still draws 164 px, so nothing
  that reads correctly today moves. Verified by: the second test in the same file.

## 3. Ship

- [x] 3.1 Run `bash scripts/verify.sh` with the corpus set. Verified by: exit 0.
- [x] 3.2 Check the Formula sheet in the browser against LibreOffice. Verified by: `Value
  from the same page` on one line.
- [ ] 3.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
