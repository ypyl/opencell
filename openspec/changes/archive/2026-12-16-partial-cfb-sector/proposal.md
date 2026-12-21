# Partial final compound-file sector is readable (L0)

## Why

Several public corpus `.xls` files failed with `a sector points past the end of the file`
even though LibreOffice opens them: `47245_test.xls`, `47251.xls`, `50426.xls`,
`53984.xls` and `ex45698-22488.xls`. Their byte length is not padded to a whole final
sector; the compound-file reader refused the short last sector even when all required
stream bytes were present.

This is a defect against **A legacy workbook opens like a modern one**: valid legacy
workbooks whose final sector is short were refused before their sheets were read.

## What Changes

- Let a compound-file sector return the available trailing bytes when the file ends inside
  that sector, while still refusing a sector whose start is past the end of the file.
- Add a compound-file reader test with a truncated trailing sector.

## Routing

0. **Does observable behavior change?** It restores opening legacy workbooks with an
   unpadded final sector.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a compound-file reader test with a short last
   sector.
3. **Does anything outside the change depend on it?** No.
