# Boolean cell text reads `true` and `false` as well as 1 and 0 (L0)

## Why

A modern workbook's boolean cell can write its value as `1`/`0` or `true`/`false`.
The reader accepted only the numeric spelling, so every `t="b"` cell in
`libreoffice/xlsx/tdf155046.xlsx` with `<v>true</v>` was shown as `FALSE` instead of
`TRUE`.

This is a defect against **'Every value appears at its own row and column'** from the
workbook-viewing spec: booleans must show the value the file stores.

## What Changes

- Accept `true` and `false` (case-insensitive) as boolean cell values alongside
  `1` and `0`.
- Add a workbook-reader test covering both spellings of both values.

## Routing

0. **Does observable behavior change?** It restores the boolean value a workbook
   already stores.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook-reader test and the corpus file.
3. **Does anything outside the change depend on it?** No.
