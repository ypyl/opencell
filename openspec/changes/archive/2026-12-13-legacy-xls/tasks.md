# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. The container

- [x] 1.1 Read the header, the FAT chain and the directory, and return streams by
  name. Verified by: a hand-built compound file with one small stream reads back
  its bytes, and one longer than the cutoff reads back through the FAT.
- [x] 1.2 Detect a sector chain that loops. Verified by: a file whose FAT points
  at itself is refused rather than hanging.
- [x] 1.3 Sniff the container from the first eight bytes and dispatch. Verified
  by: the same workbook bytes reach the right reader, and the extension is not
  consulted.

## 2. The records

- [x] 2.1 Walk records by id and length, and pick up the workbook globals and each
  sheet substream from `BOUNDSHEET`. Verified by: a hand-built stream reports its
  sheet names in file order.
- [x] 2.2 Decode `RK`, `NUMBER`, `MULRK`, `LABELSST`, `LABEL`, `BOOLERR` and the
  cached result of `FORMULA`. Verified by: a table of raw values and their
  decoded cells, including a packed integer, a packed double, and a formula whose
  result is a string.
- [x] 2.3 Decode `SST` across `CONTINUE` records, including a string cut
  mid-character and one that switches from two bytes per character to one.
  Verified by: a hand-built pair of records produces the two strings.
- [x] 2.4 Read appearance from `XF`, `FONT`, `PALETTE` and `FORMAT`. Verified by:
  `shows the cells of a legacy workbook` reads a bold cell and a date format.
- [x] 2.5 Read `COLINFO`, `ROW`, `MERGEDCELLS`, `WINDOW2` and `PANE`. Verified by:
  `shows a legacy workbook's merged range and frozen rows`.
- [x] 2.6 Refuse `FILEPASS` and a `BOF` older than BIFF8. Verified by:
  `refuses an encrypted legacy workbook` and `refuses a workbook older than Excel 97`.

## 3. The refusals

- [x] 3.1 Refuse a file that is not a container or a zip, and name HTML when the
  text starts with a tag. Verified by: `refuses an HTML table saved with a
  spreadsheet extension`, using `an HTML export` from the corpus.
- [x] 3.2 Refuse an encrypted stream inside a compound file with a message that
  says encrypted. Verified by: a container whose stream is `EncryptedPackage`.

## 4. The corpus

- [x] 4.1 Open every readable `.xls` in the corpus. Verified by: the corpus suite
  reads them and none throws.
- [x] 4.2 Compare the twins. Verified by: `a private legacy workbook` and `a private modern workbook` report the same
  sheet names and the same value in a cell that carries one.
- [x] 4.3 Write down what the twins showed in `REPO-FACTS.md`, with evidence.

## 5. Documents and ship

- [x] 5.1 Move the legacy reader from "next" to done in `README.md`, and add a
  CHANGELOG entry under `## Unreleased`. Verified by: the README no longer calls
  it next.
- [x] 5.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 5.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

5.3 is verified after this commit, by the green run and the merge that follow it.
