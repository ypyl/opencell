# Legacy formula results decode their special values at the right bytes (L0)

## Why

A BIFF8 FORMULA record marks a boolean, error, empty-string or string result with
`FF FF` in result bytes 12 and 13 and the result kind in byte 6. The reader looked
for `FF FF` in bytes 6 and 7, so it decoded those results as ordinary doubles.
A formula that cached a text result lost its following STRING record, and boolean
and error results were shown as numbers or missing.

This is a defect against **'Every value appears at its own row and column'** from the
workbook-viewing spec: a formula's stored result must appear with its own type and
value.

## What Changes

- Read the `FF FF` marker from FORMULA result bytes 12–13, the result kind from byte
  6, and a boolean or error value from byte 8; keep an empty-string result as text.
- Correct the formula test fixture to the BIFF8 layout and add boolean and error
  result cases.

## Routing

0. **Does observable behavior change?** It restores the stored result of a formula
   that the file already contains.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: legacy reader tests and the corpus files.
3. **Does anything outside the change depend on it?** No.
