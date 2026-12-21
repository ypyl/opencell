# The workbook picker accepts legacy .xls files (L0)

## Why

The product reads legacy `.xls` workbooks, but the Open workbook picker accepts only
`.xlsx`, so the browser's file dialog will not let a user select a `.xls` file at all.

This is a defect against a requirement the spec already makes: "A legacy workbook opens like
a modern one".

## What Changes

- The Open workbook picker accepts `.xlsx` and `.xls` files.

## Routing

0. **Does observable behavior change?** It restores what the legacy-workbook requirement
   already promises: a legacy workbook can be chosen.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: an App test checks the file picker accepts both
   extensions.
3. **Does anything outside the change depend on it?** No.
