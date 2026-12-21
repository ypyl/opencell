# Design

Change-local approach. The decision is
[ADR 0001](../../../adr/0001-own-the-file-readers.md), which already covers the
legacy format and names SheetJS as the fallback if it costs more than it is worth.

## Shape

| Module | Job |
|---|---|
| `src/cfb/` | the compound file: header, sector size, FAT and DIFAT chains, directory, mini-stream. Streams by exact name |
| `src/xls/` | BIFF8 records into the same model the modern reader fills |
| `src/xlsx/read.ts` | sniffs the container and dispatches |

`src/model/` and `src/ui/` do not change at all. That is the payoff of the
resolved model rule from the first change: a second format should be a folder, not
a branch.

## Sniffing

The first eight bytes decide:

- `50 4B 03 04` is a zip, so the modern reader runs.
- `D0 CF 11 E0 A1 B1 1A E1` is a compound file, so the legacy reader runs. An
  encrypted `.xlsx` also lands here, and its stream is `EncryptedPackage`, which
  the legacy reader refuses as encrypted rather than as corrupt.
- anything else is refused, and if the text starts with `<` the message says the
  file looks like HTML. That covers `an HTML export` in the corpus, which is an
  HTML table wearing a spreadsheet extension.

The extension is never consulted.

## The compound file

Header at offset 0: sector size as a power of two at 30, the FAT sector count at
44, the first directory sector at 48, the mini-stream cutoff at 56, the first mini
FAT sector at 60, and the DIFAT entries at 76. Sector chains are followed with a
visited set: a chain that loops is a broken file, not a slow one.

Streams smaller than the cutoff live in the mini-stream, which is itself a stream
in the main FAT. Both paths are needed, because `Workbook` is usually large and
`\x05SummaryInformation` is usually small.

## The records

A BIFF8 stream is a sequence of records, each a two-byte id and a two-byte length.
The reader keeps only what the model needs:

| Record | Use |
|---|---|
| `BOF` | which substream this is: workbook globals or a sheet, and its version |
| `FILEPASS` | presence alone means encrypted |
| `BOUNDSHEET` | sheet name, visibility, and where its substream starts |
| `SST` + `CONTINUE` | shared strings, including the ones that split mid-string |
| `LABELSST`, `LABEL` | text cells |
| `NUMBER`, `RK`, `MULRK` | numeric cells, including packed numbers |
| `FORMULA` | the cached result of a formula, as a double or a special value |
| `BOOLERR` | booleans and error cells |
| `FORMAT`, `XF`, `FONT`, `PALETTE` | appearance and number formats |
| `COLINFO`, `ROW` | widths and heights |
| `MERGEDCELLS` | merged ranges |
| `WINDOW2` + `PANE` | frozen rows and columns |
| `DATEMODE` | the 1900 or 1904 date system |

Everything else is skipped by its length, which is what makes an unknown record
harmless.

## The two parts that are actually hard

**Shared strings that split.** The SST record can run past 8,224 bytes, and a
string can be cut in the middle of its characters. The continuation begins with a
fresh option byte saying whether the rest is one byte or two per character. So the
reader concatenates the SST with its `CONTINUE` records into segments and keeps a
cursor that knows where a segment ended, rather than joining the bytes into one
buffer and losing the boundaries.

**Packed numbers.** `RK` stores a double as its top thirty bits, with two flag
bits: one for an integer, one for a value to multiply by 100. Reading it as a
normal number gives a plausible wrong answer, which is worse than a crash.

## Reuse

Number formats, theme colours and the model shape are already written. The legacy
reader produces a format code string and hands it to the same formatter, and
resolves the indexed palette the legacy file carries. Nothing in `src/number/` or
`src/ui/` is touched.

## Not in this change

Writing, Excel 95 and older, `.xlsb`, encryption, charts, images, and comments.
