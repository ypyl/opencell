# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

## 1. Read the tables

- [x] 1.1 Follow a sheet's table relationships and read the range, the header dxf and the
  stripe flag. Verified by: `src/xlsx/tables.test.ts`.
- [x] 1.2 Resolve the header fill, colour and weight from the dxf, and the band as that fill
  at forty percent. Verified by: the same test reading a red header and its band.

## 2. Paint them

- [x] 2.1 A header row draws its fill and font, from the colours the file names. Verified
  by: `draws a table header from the colours the file names`.
- [x] 2.2 Alternating data rows draw a band where the cell has no fill of its own. Verified
  by: `draws the bands a table asks for`.
- [x] 2.3 A cell's own fill wins. Verified by: a cell inside the table that carries a fill
  keeps it.

## 3. Prove it on the file

- [x] 3.1 Compare the first sheet of `a private workbook`
  against LibreOffice. Verified by: the orange header and the peach bands.
- [x] 3.2 Record the approximation in `REPO-FACTS.md`. Verified by: the fact naming the band
  rule and the thirteen tables.

## 4. Ship

- [x] 4.1 Add a `CHANGELOG.md` line. Verified by: it says what a reader now sees.
- [x] 4.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
