# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. The harness and the model

- [x] 1.1 Add a test helper that builds a workbook as bytes: a zip of stored
  entries, no compressor, so a test needs no fixture file and no network.
  Verified by: a zip test reads back an entry it wrote.
- [x] 1.2 Add a corpus helper that reads `OPENCELL_FIXTURES` and exposes the
  fixture paths, skipping when the variable is unset. Verified by: `npm test`
  passes with the variable set and unset.
- [x] 1.3 Define the model types in `src/model/`. Verified by: types compile
  under `strict` with no `any`.

## 2. The container

- [x] 2.1 Read the end of central directory and the central directory, bounded to
  the last 64 KB. Verified by: a stored-entry zip built in the test reports its
  entries and sizes.
- [x] 2.2 Read one entry: local header, variable fields, method 0 pass-through
  and method 8 through `DecompressionStream('deflate-raw')`. Verified by: a
  deflated entry reads back as its original bytes.
- [x] 2.3 Enforce the entry count, the per-entry size and the total uncompressed
  size. Verified by: a zip declaring more entries than the limit is refused with
  a message naming the limit; `refuses a workbook beyond a size or cell limit`.
- [x] 2.4 Refuse a part whose text carries `<!DOCTYPE`. Verified by:
  `refuses a part that declares an external entity`.

## 3. The workbook

- [x] 3.1 Read `workbook.xml` and its rels for the sheet names, order, state and
  part names. Verified by: `lists the visible sheets in the file's order` and
  `omits a hidden sheet from the list`.
- [x] 3.2 Decode a sheet part into cells: shared strings, inline strings,
  booleans, errors, formula string results, numbers, and the `r` attribute both
  present and omitted. Verified by: `shows text, numbers, booleans and errors
  where they belong`, `shows nothing in a cell the file leaves empty`,
  `shows a formula's stored result rather than its formula`.
- [x] 3.3 Enforce the sheet, cell, row, column and shared-string limits. Verified
  by: a workbook over the cell limit is refused with the number in the message.
- [x] 3.4 Fail the whole workbook when one part cannot be read. Verified by:
  `shows no partial sheet when a part cannot be read`.
- [x] 3.5 Run the reader against the corpus. Verified by: every readable file in
  the corpus opens, and the 209 byte one is refused with a message; the corpus
  tests skip when the variable is unset.

## 4. The grid

- [x] 4.1 Mount two virtualizers on one scroll element with distinct index
  attributes, cells absolutely positioned in a spacer. Verified by:
  `opens a sheet of a hundred thousand cells without drawing every cell` counts
  the drawn cells and finds them near the window size.
- [x] 4.2 Draw the row and column headers as an overlay translated on scroll.
  Verified by: `keeps the row and column headers in view while scrolling`.
- [x] 4.3 Add the file picker and the sheet tabs. Verified by:
  `shows the first sheet of a chosen workbook`, `shows the sheet the user
  selects`, and `reports a file that is not a workbook`.
- [x] 4.4 Prove nothing is uploaded. Verified by: `sends no part of the workbook
  over the network`, with `fetch` and `XMLHttpRequest` spied and asserted silent.

## 5. Documents and ship

- [x] 5.1 Add the limits to the user-facing message and to `README.md`.
  Verified by: the message text and the README table name the same numbers.
- [x] 5.2 Update `README.md` status and `CHANGELOG.md` under `## Unreleased`,
  including that a date shows its serial number until the appearance change.
  Verified by: the entry says what a user can now do and names no version.
- [x] 5.3 Record in `REPO-FACTS.md` where the corpus lives and that a test reads
  it from `OPENCELL_FIXTURES` and skips when unset. Verified by: the fact carries
  the path, the variable and the date.
- [x] 5.4 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 5.5 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

5.5 is verified after this commit, by the green run and the merge that follow it.
