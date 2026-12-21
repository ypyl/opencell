# Legacy shared strings skip the continuation option byte at a boundary (L0)

## Why

When a legacy shared string's header ends exactly at the end of an SST record, its
characters start at the first byte of the CONTINUE record. That byte is the
compression option for the continued character data. The legacy reader began reading
characters at that option byte instead, so `47245_test.xls` OCPO gained a leading NUL
and dropped the last character in 28 cells, then read the next string out of step.

This is a defect against **'Every value appears at its own row and column'** from the
workbook-viewing spec: the shared string must appear as the file stores it.

## What Changes

- Consume the continuation option byte when shared-string character data starts at
  the beginning of a CONTINUE record, including when the string header ended at the
  previous record's boundary.
- Add a legacy reader test whose SST string header ends exactly on the record boundary.

## Routing

0. **Does observable behavior change?** It restores the stored text of those shared
   strings.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test and `47245_test.xls`.
3. **Does anything outside the change depend on it?** No.
