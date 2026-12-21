# Table cells take the alignment the table sets (L0)

## Why

A table can carry a `dataDxfId` or `headerRowDxfId` whose dxf holds alignment, not just a
fill. One table in `a private workbook` has
`dataDxfId="32"` with horizontal centre alignment. LibreOffice centres its numbers and
text in the table's data rows; this product ignored the data dxf and drew the numbers
right-aligned and text left-aligned.

This is a defect against a requirement the spec already makes: "A cell keeps the
appearance the file gives it" says the product draws horizontal and vertical alignment
and applies the table's own formatting where a cell carries none of its own.

## What Changes

- The dxf fragment reader reads an alignment's horizontal and vertical values.
- A table carries the header and data alignment its header and data dxfs name.
- The grid applies the table's header alignment to the header row and its data alignment
  to data rows, only where the cell carries no alignment of its own.

## Routing

0. **Does observable behavior change?** Yes: table cells align as the table's dxf says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests check the resolved alignment and
   grid tests check the rendered `text-align` and vertical alignment.
3. **Does anything outside the change depend on it?** No; the requirement already promises
   it and no decision changes.

## Out of scope

- Conditional-formatting alignment beyond what the shared dxf fragment reader exposes.
- Table borders and wrap text.
