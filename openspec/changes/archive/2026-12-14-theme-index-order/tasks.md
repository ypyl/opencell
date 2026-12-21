# Tasks

## 1. Translate the index

- [x] 1.1 Map 0 to background 1, 1 to text 1, 2 to background 2, 3 to text 2, and leave the
  rest alone. Verified by: `reads a theme index` reading black for text 1 and white for
  background 1.
- [x] 1.2 Leave a number the palette does not hold unresolved. Verified by: the existing
  index 99 case.

## 2. Prove it on the file

- [x] 2.1 Read `a private workbook` and check that its fonts resolve to black.
  Verified by: the corpus read in the browser, where the sheet's text turns black.
- [x] 2.2 Check the sheets that already looked right, such as the pink panel of
  `a private sample workbook`, still do. Verified by: the accent colours are unchanged.

## 3. Ship

- [x] 3.1 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 3.2 Archive, commit, push, wait for a green run, merge with `--no-ff`.
