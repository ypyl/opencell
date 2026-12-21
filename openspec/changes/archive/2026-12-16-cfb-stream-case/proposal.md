# Compound-file stream lookup ignores case (L0)

## Why

Five public corpus `.xls` files that LibreOffice opens failed with `it holds no workbook
stream`: `BOOK_in_capitals.xls`, `WORKBOOK_in_capitals.xls`, `NoGutsRecords.xls`,
`OddStyleRecord.xls` and `bug66319.xls`. Their compound files name the stream `BOOK` or
`WORKBOOK`; OLE2 stream names compare case-insensitively, but the reader looked only for
exact `Workbook` / `Book`.

This is a defect against **A legacy workbook opens like a modern one**: valid legacy files
with a differently-cased workbook stream were refused before their sheets opened.

## What Changes

- Compare compound-file stream names case-insensitively when reading and when detecting
  encrypted containers.
- Add a compound-file reader test with an upper-case stream name.

## Routing

0. **Does observable behavior change?** It restores opening legacy workbooks whose
   workbook stream differs only by letter case.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a compound-file reader test and the five
   corpus workbooks.
3. **Does anything outside the change depend on it?** No.
