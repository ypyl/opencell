# Legacy formula text results keep their formula flag (L0)

## Why

A legacy formula whose stored result is text comes as a FORMULA record followed by a
STRING record. The reader stored the string but did not mark that cell as a formula,
so the editor offered to change a formula cell and the reader looked like it held a
plain text cell. For example `44861.xls` reporting A1 and the text results in the
Apache POI function test workbooks had `formula: false`.

This is a defect against **'A formula cell cannot be edited'** from the cell-editing
spec and **'shows a formula's stored result rather than its formula'** from the
workbook-viewing spec.

## What Changes

- Mark a legacy STRING record's cell as coming from a formula, like other formula
  results.
- Extend the legacy formula test to assert the string result carries the formula flag.

## Routing

0. **Does observable behavior change?** It restores the existing promise that a
   formula cell cannot be edited.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test and the corpus files.
3. **Does anything outside the change depend on it?** No.
