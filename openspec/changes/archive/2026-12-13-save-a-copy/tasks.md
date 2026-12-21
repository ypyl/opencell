# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. The zip writer

- [x] 1.1 Write entries into a zip with correct sizes, CRCs and offsets, deflated
  through `CompressionStream`. Verified by: a zip written by hand is read back by the
  reader with every entry intact.
- [x] 1.2 Keep an entry's name and bytes when it is not changed. Verified by:
  `leaves an untouched part byte for byte`.

## 2. Rewriting a sheet part

- [x] 2.1 Replace an existing cell's value with an inline string or a number. Verified
  by: `saves a workbook with an edited cell`, read back through the reader.
- [x] 2.2 Refuse a cell that is not in the part, and report it. Verified by:
  `reports a cell it could not rewrite`.
- [x] 2.3 Leave a formula cell alone, since the reader refuses to edit one. Verified
  by: a saved workbook keeps the formula's cached value.

## 3. The save path

- [x] 3.1 Build the blob and download it as a new file. Verified by:
  `writes only the file the user chooses`, asserting that the download is the only
  output and that no write API is called.
- [x] 3.2 Report the cells that were not written in the interface. Verified by: a
  save with one refused cell shows a message naming it.

## 4. The rehearsal

- [x] 4.1 Save every readable workbook in the corpus with one cell edited, read each
  result back, and record what changed. Verified by: a rehearsal note in the change
  folder with the counts, and the parts that differ.

## 5. Documents and ship

- [x] 5.1 Supersede the writing paragraph of ADR 0001 by flipping its status, and
  update the README and CHANGELOG. Verified by: no document still says the product
  cannot save.
- [x] 5.2 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0 with
  the commands and their output in the archive commit.
- [ ] 5.3 Archive, commit, push, wait for a green run, merge with `--no-ff`. Verified
  by: the run URL in the merge commit for the merged sha.

5.3 is verified after this commit, by the green run and the merge that follow it.
