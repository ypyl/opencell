# Workbook relationships resolve inside the package (L0)

## Why

The public corpus sweep failed 25 valid workbooks with `a sheet points outside the
workbook`. Their workbook relationship files carry legitimate links such as
`../customXml/item1.xml`; the reader rejected every target containing `..` instead of
resolving it against the `xl/` base and only refusing a target that leaves the package.
LibreOffice opens all 25 files.

This is a defect against **A workbook is opened from the user's device** and **Every value
appears at its own row and column**: valid workbooks with customXml or other
`../`-relative relationships were refused before their sheets opened.

## What Changes

- Resolve workbook relationship targets by normalising their path segments against the
  package root; allow `..` that stays inside the package and refuse only escapes.
- Add tests for an in-package `../customXml/...` relationship and an escaping target.

## Routing

0. **Does observable behavior change?** It restores opening valid workbooks that carry
   in-package relative relationships.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests cover both an in-package
   relationship and an escaping one.
3. **Does anything outside the change depend on it?** No.
