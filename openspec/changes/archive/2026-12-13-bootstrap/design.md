# Design

Change-local approach for bootstrap. The decision itself is in
[ADR 0001](../../../adr/0001-own-the-file-readers.md).

## Shape

A reader per container, one model, one grid. Each module has one job, so a later
change can replace one without touching the others.

| Module | Job | Depends on |
|---|---|---|
| `src/zip/` | Read the zip container: end of central directory, central directory, local headers, `DecompressionStream('deflate-raw')`. Entries by exact name. | nothing |
| `src/cfb/` | Read the OLE2 compound file: header, FAT, DIFAT, directory, mini-stream. Streams by exact name. | nothing |
| `src/formats/xlsx/` | Read `xl/workbook.xml`, `sharedStrings.xml`, `styles.xml`, `worksheets/*.xml` and fill the model. | `zip`, `model` |
| `src/formats/xls/` | Read BIFF8 records (SST, LABELSST, NUMBER, RK, MULRK, FORMULA, XF, FONT, FORMAT, COLINFO, ROW, MERGEDCELLS, WINDOW2) and fill the model. | `cfb`, `model` |
| `src/model/` | The neutral workbook: sparse cells, merges, column widths, row heights, freeze panes, resolved appearance, display strings. | nothing |
| `src/ui/` | Mantine chrome and the virtualized grid. Never sees a container, an XML part, or a record. | `model` |

## The rule that makes the second reader cheap

`src/model/` holds **resolved** values: a colour is an rgba string, a number
format is a format code, a font is a size and a weight. It never holds a reference
into a format-specific table.

This matters because the two formats resolve style differently. `.xlsx` carries
theme colours with a tint, and a shared style index that points at a cell format
which points at a font and a fill. `.xls` carries an indexed 56-colour palette
and an XF record that points at a FONT record. If the model kept the index, every
consumer would need to know which format produced it, and the second reader would
turn into a refactor of the first.

The grid is therefore written once, against the model, and the legacy reader adds
a folder rather than a branch.

## Limits

Reading is where untrusted input lands, so the bounds belong to the design and
not to a later hardening pass. The numbers are set by the first fixture corpus;
the list is fixed now so each reader is written against it.

Both containers:

- compressed and uncompressed size per entry or stream, and a total
- entry count, sector count
- sheet count, row count, column count
- refuse a part whose XML carries a `DOCTYPE`
- render cell text as text, never as HTML
- accept a hyperlink only for `http:`, `https:` and `mailto:`

Compound files additionally:

- visited-sector set, so a FAT chain that loops terminates
- a record whose declared length overruns the stream ends that parse
- the OLE2 signature is checked first, so an encrypted workbook is reported as
  encrypted rather than corrupt

`threat-model.md` in this folder records why each one exists.

## Not in this change

No renderer, no parser, no grid, and no fixture. The scaffold holds an empty app
and one test that proves it mounts and builds.

When the corpus arrives, `.xls` fixtures are produced by converting the `.xlsx`
fixtures with LibreOffice from the command line, so both readers face the same
document and the grid can be compared against one expected rendering.
