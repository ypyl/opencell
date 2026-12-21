# 0005. Draw a table's header and bands, and not its whole style

- Status: Superseded by 0007
- Date: 2026-12-14

## Context

An Excel table is not a range with formatting. It is an object: the sheet carries a table
part naming a range and a **style by name**, and the colours of that style live in Excel,
not in the workbook. A cell inside the table therefore carries no fill of its own.

`a private workbook` has thirteen tables. The first renders
in LibreOffice with an orange header row and alternating peach rows; in this product it
renders as an unbroken white block, because not one of those fills is on a cell.

The file does carry some of the colours. The table names dxf records in the workbook's
style part: `headerRowDxfId="14"` holds the header's bold white font on accent 2, and the
border dxfs hold the rule under the header. What the file does **not** carry is the band
colour, which Excel derives from the style name `TableStyleMedium3`.

Two honest options:

- **Draw nothing the file does not state.** The table is then a plain grid, which is what
  it is today, and a reader cannot see where a table begins.
- **Draw the parts the file states, and derive the band from the header's own colour.**
  The header fill, its font and its rule come from dxfs the file names. The band is the
  header's colour at forty percent, which is the relationship every built-in table style
  uses between its header and its bands.

## Decision

We will draw a table's header row and its row bands, from the colours the file names, and
stop there.

In scope: the header row's fill, font weight, font colour and bottom rule; alternating row
bands for a table that asks for them; the table's own outline.

Out of scope: the sixty built-in style palettes, so a band is derived from the header rather
than reproduced from Excel's library; column stripes; the emphasis of a first or last
column; total rows; and the filter buttons a header draws, which are a control this product
does not have.

The ceiling is recorded as a `shortcut:` in the code, with the trigger being a workbook
whose tables use a style whose header is not the band's base colour.

## Consequences

- A table reads as a table: where it starts, where its header is, and which rows belong to
  it.
- A band can be the wrong tint for a style whose header and band are not the same colour,
  which is a visible approximation rather than a hidden one.
- The model gains one more resolved list per sheet, so the second reader can fill it.
- A cell's own fill still wins over the table's, which is how a workbook behaves.

## Alternatives

- **Reproduce Excel's table-style library.** Sixty styles, each with a dozen parts, and
  every one of them a fact we would be maintaining by eye. It would still miss custom
  styles, which live in the workbook's `tableStyles` block and are a smaller problem.
- **Draw only a border around the range.** It marks the table without pretending to know
  its colours, but the user asked for the bands, and the bands are what a reader scans by.
