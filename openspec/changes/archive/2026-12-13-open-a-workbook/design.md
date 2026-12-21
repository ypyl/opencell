# Design

Change-local approach for the first reader. The decision is
[ADR 0001](../../../adr/0001-own-the-file-readers.md); this file is how this
change gets there.

## Shape

| Module | Job | Depends on |
|---|---|---|
| `src/zip/` | the container: end of central directory, central directory, local header, `DecompressionStream('deflate-raw')` for method 8 and a pass-through for method 0 | nothing |
| `src/xlsx/` | the parts: `workbook.xml`, `workbook.xml.rels`, `sharedStrings.xml`, `worksheets/*.xml` | `zip`, `model` |
| `src/model/` | the model the grid draws, with resolved values only | nothing |
| `src/ui/` | the picker, the sheet tabs, the grid | `model` |

The model is the seam. `src/ui/` imports `src/model/` and nothing else, which is
what lets the legacy reader arrive as a folder later.

## Reading a workbook

1. Scan the last 64 KB for the end-of-central-directory signature. The comment
   can be 65,535 bytes, so the window is bounded but not small.
2. Read the central directory: name, method, compressed and uncompressed size,
   local header offset.
3. For one part: seek the local header, skip its variable-length fields, then
   inflate or copy.
4. Parse with `DOMParser` in `application/xml`, after refusing any part whose
   text carries `<!DOCTYPE`.
5. `xl/workbook.xml` gives the sheet names, their order and their `state`. The
   rels file maps a sheet id to its part name. Neither alone is enough.
6. `xl/sharedStrings.xml` is read once, on the first string cell, not up front.
7. Every sheet part is read before anything is drawn. That is what makes a
   failure all-or-nothing: one unreadable sheet refuses the workbook rather than
   showing the others. The cost is that a 13 sheet workbook parses 13 parts, which
   the limits keep bounded.

Cell decode: `t="s"` indexes the shared strings, `t="inlineStr"` reads `is/t`,
`t="b"` is a boolean, `t="e"` is an error, `t="str"` is a formula's string
result, and an absent `t` is a number. A cell with `f` and no `v` shows empty.

Address: `r="B7"` gives the column and row explicitly, and the file is allowed to
omit it, in which case the cell follows the previous one and the row follows the
row above. Both forms must be handled or a real file lands every cell in column
A.

## The model

```
Workbook { sheets: SheetRef[] }
SheetRef { id, name, hidden, part }
Sheet    { name, rowCount, columnCount, cells: Map<"row:col", Cell> }
Cell     { type: 'text' | 'number' | 'boolean' | 'error', value, display }
```

`display` is filled by the reader today and by the appearance change later. It
holds a resolved string, never an index into a style table.

## The grid

Two virtualizers share one scroll element, and each needs its own index
attribute because a cell element is measured by both:

```
row virtualizer:    indexAttribute 'data-row-index'
column virtualizer: indexAttribute 'data-col-index', horizontal
```

Cells are absolutely positioned inside a spacer of `totalSize`, so the DOM holds
about `visibleRows * visibleColumns` cells, around 800 in a normal window.
Default row height 24 and column width 96 until the appearance change supplies
real sizes.

Headers are an overlay, not sticky elements. Sticky positioning needs normal
flow, and the cells are absolute, so the overlay translates by `-scrollTop` and
`-scrollLeft` on scroll. This is the known-fiddly part and it gets its own test
that scrolls and reads the header text.

Read-only. No selection, no keyboard navigation, no editing in this change.

## Limits

Enforced, and the number appears in the message.

| Limit | Value | Why |
|---|---|---|
| file size | 64 MB | the 27.5 MB stress file opens with room |
| uncompressed total | 256 MB | about a 4:1 ratio on the largest file |
| entries | 4,096 | a workbook has tens, a zip bomb has millions |
| sheets | 200 | |
| cells per sheet | 5,000,000 | the 4M cell stress file must open |
| rows, columns | 1,048,576 and 16,384 | Excel's own ceiling |
| shared strings | 1,000,000 | |

## Fixtures

The corpus lives outside the repository, next to it. A test reads the path from
`OPENCELL_FIXTURES` and skips when it is unset, so the committed suite is green
on CI where the corpus does not exist.

Two kinds of test, and the split matters:

- **Committed tests build their own bytes.** A zip with stored entries needs no
  compressor, so a test can assemble a workbook in memory and hand it to the
  reader. These carry the scenario titles and run everywhere.
- **Corpus tests** run the same reader against the real files and skip without
  the variable. They catch what a hand-built zip cannot: a real Excel file that
  omits `r` attributes, a 1904 workbook, the 209 byte broken one.

## What this change does not do

Styles, number formats, merged ranges, frozen panes, selection, keyboard
navigation, editing, images and the legacy container.
