# Design

## Detection and entry point

`src/read.ts` already tests ZIP and Compound File magic before refusing. For anything
else, decode the first bytes as text: if it is HTML carrying a `<table>`, call
`readHtmlWorkbook(bytes)`; HTML with no table and plain text keep the refusal path.
An HTML export is not editable through Save a copy (`sheet.part` is empty), like the other
read-only readers.

## Reader: `src/html/read.ts`

Decode with the export's charset (`windows-1252` for the classic Excel `iso-8859-1`
header, `utf-8` when declared) and parse with `DOMParser().parseFromString(text,
'text/html')`. The classic Excel metadata lives inside IE conditional comments, so read
the sheet names and `<x:DoNotDisplayGridlines/>` from the raw text with regular expressions
(fallback `Sheet1`, `Sheet2`, ...).

### Styles

Collect simple rules from every `<style>` block (strip HTML comment markers and CSS
comments), map `.class` and tag rules, resolve `mso-style-parent` chains, then overlay
row class/inline styles and cell class/inline styles. Recognise background/background-color,
color, font-family, font-size, font-weight, font-style, text-decoration,
text-align/vertical-align, white-space and mso-rotate; map named and hex/rgb colours to the
model's rgba strings. An `<a>` link from the HTML's `a:link` rule gets its colour and
underline, and its allowed `http`, `https` or `mailto` href becomes the cell link.
Intern the resolved styles so repeated cells share one entry.

### Grid and table geometry

Walk the table's rows in order with a column cursor that skips cells covered by a
previous rowspan. A `colspan`/`rowspan` larger than one records a merge range and stamps
the covered positions; row `display:none` or zero height becomes a hidden row. Text is
extracted from the DOM, turning `<br>` into a newline and collapsing the export's HTML
whitespace. Each non-empty cell becomes a text cell with its display text and interned
style; empty styled or merged anchors are kept so their fills and spans draw.

`<col>` elements give column widths in points (style) or pixels (width attribute), with
`span`; `tr` styles give row heights in points. `<x:DoNotDisplayGridlines/>` clears the
sheet's gridline flag. The same limits as the other readers guard cells per sheet.

## Tests

`src/html/read.test.ts` covers the four spec scenarios with hand-built HTML (one class
style, inline style, anchor, colspan/rowspan, col widths, row heights, metadata name and
hidden gridlines). `src/read.test.ts` keeps the plain-text refusal and checks the HTML
entry point. `src/html/corpus.test.ts` opens `an HTML export` and `a legacy OLE2 workbook`
when `OPENCELL_FIXTURES` is set.
