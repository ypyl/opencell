# Tasks

Each task names how completion is verified. Every scenario in the delta spec is
paired with the test that carries its title.

## 1. Colour and the theme

- [x] 1.1 Resolve `rgb`, `theme` with tint, and `indexed` to an `rgba` string,
  with the 64 colour palette and the HLS tint. Verified by: a unit test for each
  form, including one known tint pair, and a unit test that an unresolvable colour
  returns the default.
- [x] 1.2 Read `theme1.xml` for the colour scheme. Verified by: a workbook built
  with a custom accent colour resolves to it.

## 2. The number formatter

- [x] 2.1 Sections, `0` `#` `?` `.` `,` `%`, `General`, quoted and escaped
  literals, currency symbols and `@`. Verified by: `shows a percentage and a
  currency amount`, and a table of format codes with their expected strings.
- [x] 2.2 Dates and times from a serial number, in the 1900 and the 1904 system.
  Verified by: `shows a date as a date rather than its serial number`, a leap-year
  case at serial 60, and a 1904 case.
- [x] 2.3 Fall back to the stored value for a format the formatter does not
  understand. Verified by: `shows the stored value when the format cannot be read`.

## 3. Styles from the file

- [x] 3.1 Read `styles.xml`: fonts, fills, borders, number formats and cell
  formats, and intern the result per distinct appearance. Verified by: a workbook
  built with two cells sharing one style reports one entry in `styles`.
- [x] 3.2 Apply a cell's `s` attribute to its resolved style. Verified by:
  `draws a bold filled cell the way the file describes it`.
- [x] 3.3 Draw only the borders the file sets. Verified by: `draws only the
  borders the file sets`.
- [x] 3.4 Survive a missing or unparsable style part. Verified by: `opens a
  workbook with no style part at all` and `opens a workbook whose style part
  cannot be read`.
- [x] 3.5 Read `workbookPr` for the 1904 date system and pass it to the
  formatter. Verified by: the corpus test for
  `a Mac-produced workbook` shows a date, not a serial number.

## 4. Sizes and wrapping

- [x] 4.1 Read `<cols>` and `<row ht>`, with the defaults for what the file does
  not size. Verified by: `draws a column at the width the file gives it` and
  `falls back to the default width for a column the file does not size`.
- [x] 4.2 Compute a row height for wrapped text, with the measurer as a
  parameter. Verified by: `wraps text inside its cell and grows the row`, using a
  measurer that fixes the width of a character.
- [x] 4.3 Keep an unwrapped cell on one line. Verified by: `cuts text that does
  not wrap at the cell edge`.

## 5. Draw it

- [x] 5.1 Draw rows as containers at the height the model gives them, cells
  inside at the column offsets. Verified by: the existing grid tests still pass,
  and a row with wrapped text is taller than a default row.
- [x] 5.2 Apply fill, text colour, weight, italic, underline, strikethrough,
  size, alignment, borders and wrapping from the resolved style. Verified by: a
  rendering test reads the computed style of a known cell.
- [x] 5.3 Keep the 100,000 cell test green after rows become containers.
  Verified by: `opens a sheet of a hundred thousand cells without drawing every
  cell` still passes.

## 6. Documents and ship

- [x] 6.1 Remove the README line that says a date shows a serial number, and add
  a CHANGELOG entry under `## Unreleased`. Verified by: neither says a date is a
  number, and no entry names a version.
- [x] 6.2 Run the corpus suite with `OPENCELL_FIXTURES` and record what changed
  in `REPO-FACTS.md` if anything surprised us. Verified by: the corpus tests pass
  and any new fact carries its evidence.
- [x] 6.3 Run `review-change`, then `bash scripts/verify.sh`. Verified by: exit 0
  with the commands and their output in the archive commit.
- [ ] 6.4 Archive, commit, push, wait for a green run, merge with `--no-ff`.
  Verified by: the run URL in the merge commit for the merged sha.

6.4 is verified after this commit, by the green run and the merge that follow it.
