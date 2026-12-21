# File readers

One folder per container format, and one model they all fill.

```
src/xlsx/   zip + XML                              (Excel 2007 and later)
src/xls/    compound file + BIFF8 records          (Excel 97 to 2003)
src/html/   HTML table exports in a spreadsheet file
```

Each reader takes the workbook bytes and returns a workbook in the model under
`src/model/`. No reader imports from `src/ui/`. Some parse XML or HTML with the
platform's `DOMParser`, so a reader can use DOM parsing interfaces without
touching the page or changing the document.

`readWorkbook` chooses the reader from the first bytes of the file, never from
its name, so an HTML table export saved as `.xls` reaches the HTML reader.

## The rule that keeps the second reader cheap

The model holds resolved appearance: an rgba colour, a font size and weight, a
number format code. It never holds an index into a format-specific table.

`.xlsx` resolves theme colours with a tint, and `.xls` resolves a 56-colour
indexed palette. If the model kept the index, every consumer would have to know
which format produced it, and adding the second reader would become a refactor of
the first.
