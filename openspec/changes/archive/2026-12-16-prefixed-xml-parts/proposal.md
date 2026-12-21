# Namespace-prefixed workbook XML opens (L0)

## Why

Nine public corpus workbooks failed with `it has no sheets` even though LibreOffice opens
them: their workbook and worksheet parts use a namespace prefix (`<s:workbook>`,
`<x:workbook>`, `<x:sheet>`, `<x:worksheet>`, `<x:row>`, `<x:c>`). The reader looked up
DOM elements by qualified tag name and the sheet scanner required unprefixed row, cell and
child names, so the sheets and cells disappeared. Relationships/charts/drawings parts can
be prefixed in the same way.

This is a defect against **A workbook is opened from the user's device** and **Every value
appears at its own row and column**: valid prefixed OOXML parts were ignored, losing all
sheets or cells.

## What Changes

- Look up workbook, sheet, shared-string, column, pane, merge, view, protection, format,
  hyperlink, chart, drawing and relationship elements by local name.
- Make the sheet scanner match optional namespace prefixes on row, cell and cell-child
  tags, and parse prefixed inline rich text.
- Add a reader test for a prefixed workbook and worksheet.

## Routing

0. **Does observable behavior change?** It restores opening valid workbooks whose XML
   parts carry namespace prefixes.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a prefixed workbook/worksheet reader test.
3. **Does anything outside the change depend on it?** No.
