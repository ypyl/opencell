# 0007. Draw built-in table styles from the theme

- Status: Accepted
- Date: 2026-12-15

## Context

ADR 0005 drew a table's header from the `dxf` records a table part names and
derived its row band as that header colour at forty percent. It left the built-in
table style palettes out of scope on the grounds that sixty styles would be
maintained by eye.

A second look at `a private workbook` shows the
ceiling is too low. The workbook has thirteen tables in five built-in styles:
Medium 3, Medium 2, Medium 9, Medium 10 and Light 9. Only some of those tables
carry a header `dxf`. The table on `one table` names
`TableStyleMedium3` and carries no header `dxf` at all, so this product drew it
as a white grid while LibreOffice drew an orange header and alternating peach
rows. The same workbook's other sheets show the same gap.

Probing LibreOffice's rendering of all sixty built-in table style names shows
that they are not sixty arbitrary palettes. Each family (Light, Medium, Dark)
selects a theme accent, a header fill and text colour, and one of a handful of
row-band patterns: one light band alternating with no fill, two light tones
alternating, or darker tones. The theme accents already reach the reader.

## Decision

Resolve a built-in table style name to its header fill, header text colour, bold
weight and row bands from the workbook's theme accents and lighter or darker
tints of them. Carry both band colours in the model so a two-tone style draws
both tones on alternating rows. A header fill, colour or weight the table's own
`dxf` states still wins. A style name that is not one of the built-ins keeps the
old fallback: the header `dxf`, with a band derived from its fill.

In scope: the sixty built-in Light, Medium and Dark table style names, for the
header row and the row bands each asks for.

Out of scope: column stripes, first and last column emphasis, total rows, filter
buttons, custom table styles in the workbook's `tableStyles` block (their `dxf`
fallback is unchanged), and table borders.

## Consequences

- This ADR supersedes ADR 0005; the shortcut that derived every band by eye from
  the header dxf at forty percent is gone for built-in styles.
- A table with no cell fills of its own now reads as a table: where it begins,
  which row is its header, and which rows alternate.
- The model gains one more resolved colour per table, and both readers fill it.
- A workbook with a custom table style still depends on the header `dxf`; one
  without a header `dxf` stays unstyled rather than guessed.

## Alternatives

- **Map only the five styles this workbook uses.** Small, but the next workbook
  with a different Medium or Light style reopens the same gap, and the five
  entries are not simpler than the family patterns once the accents are read.
- **Keep the derived forty-percent band.** Leaves every table without a header
  `dxf` blank, which is the defect this change fixes, and even with a header
  `dxf` gives a band darker than the built-in styles draw.
- **Read `tableStyles` from the workbook.** A workbook may define a custom
  style there, but the built-in styles are usually named without a definition,
  which is the case here.
