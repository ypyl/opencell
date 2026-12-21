# Design

Change-local approach. The decision is
[ADR 0001](../../../adr/0001-own-the-file-readers.md); this file is how the
appearance gets from the file to the screen.

## Shape

Three new modules and three changes to what exists.

| Module | Job |
|---|---|
| `src/xlsx/theme.ts` | the theme colour scheme, the legacy indexed palette, and the tint and shade a colour may carry |
| `src/xlsx/styles.ts` | `styles.xml` into resolved appearance, and a cell's style index into one of them |
| `src/number/format.ts` | an Excel format code into a display string, and a serial number into a date |
| `src/model/` | gains a style per distinct appearance, the column widths, the row heights, and the `date1904` flag |
| `src/ui/Grid.tsx` | applies the resolved style, and draws rows as containers so a wrapped row can grow |
| `src/xlsx/read.ts` | reads `<cols>`, `<row ht>`, the cell `s` attribute and `workbookPr` |

## Resolved, then interned

`CONVENTIONS.md` forbids a cell holding a reference into a format-specific table.
It does not forbid the model holding one resolved style and pointing cells at it,
which is a different thing: the entry is already `#ff0000` and `700`, not
"style index 27 of `styles.xml`".

So the model holds:

```
Workbook { sheets, styles: ResolvedStyle[], date1904 }
Sheet    { name, hidden, rowCount, columnCount, columnWidths, rowHeights, cells }
Cell     { type, value, display, style: number }
ResolvedStyle { bold, italic, underline, strike, size, color, fill,
                align, valign, wrap, border: { top?, right?, bottom?, left? } }
```

A four million cell sheet holds a handful of styles, and the grid reads numbers
only.

## Colours

A cell colour arrives in one of four forms, and all of them resolve to an
`rgba(...)` string:

- `rgb` with eight hex digits.
- `theme` plus an optional `tint`. The scheme lives in `theme1.xml`, and the tint
  is applied in HLS: a positive tint moves luminance toward 1, a negative one
  toward 0. Getting this wrong makes every accent colour look washed out, so the
  formula is written once and tested with a known pair.
- `indexed`, the 64 colour legacy palette.
- nothing, which means automatic and inherits.

A colour that cannot be resolved falls back to the default rather than throwing.
An appearance problem must never stop a workbook from opening.

## Numbers

`src/number/format.ts` is pure and takes `(value, formatCode, date1904)`.

Supported, and this is the whole contract:

- up to four sections split on `;`, for positive, negative, zero and text
- `0`, `#`, `?`, `.`, `,`, `%`, and `General`
- quoted literals, backslash escapes, and currency symbols
- `@` for text
- dates and times: `y`, `m`, `d`, `h`, `s`, `AM/PM`, with the 1900 leap-year bug
  and the 1904 flag both handled
- bracketed chunks that carry a locale or a colour are dropped

Not supported, and the reason the spec says "a format the product does not
understand shows the stored value":

- accounting padding (`_(` and `* `), so an accounting cell shows its number and
  symbol lined up without the padding
- fractions, scientific notation, and conditional section brackets

The fallback is the value the file stores. Showing `45672` is a bad date; showing
nothing is a lost cell.

## Sizes and wrapping

An Excel column width is a count of `0` characters, so pixels are
`round(width * 7 + 5)`. A row height is in points, so pixels are `round(ht * 4 / 3)`.
Defaults are 96 and 24 when the file is silent.

A wrapped cell needs a taller row, and the file often stores that height already.
When it does not, the height is computed: the text is measured with a canvas in
the cell's font where a canvas exists, and at seven pixels a character where it
does not, then divided by the column width to get a line count. The reader does
this, so the model carries final pixel heights and the grid never measures
anything.

That also makes it testable: the measurer is a parameter, so a test fixes the
width of every character and asserts the height.

## What fails, and how

| Failure | Result |
|---|---|
| no `styles.xml` | default appearance, workbook opens |
| `styles.xml` that will not parse | default appearance, workbook opens, values unchanged |
| a colour that does not resolve | default colour, cell draws |
| a format code that does not parse | the stored value shows |
| a sheet part that will not parse | the workbook is refused, as before |

The split matters. Appearance and formatting are presentational and recoverable;
a missing sheet is data loss and stays fatal.

## Grid change

Rows become containers positioned at `row.start`, each holding its cells at the
column offsets, rather than every cell positioned on its own. The row container
carries the height from the model, so a wrapped row is taller without any
measurement in the browser, and the cells inside fill it.

## Not in this change

Merged ranges, frozen panes, conditional formatting, rich text runs, charts,
images, and any font the machine does not have.
