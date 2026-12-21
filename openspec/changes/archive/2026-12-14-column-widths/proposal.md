# A column is as wide as the file says (L0)

## Why

A workbook stores a column width as a count of the digit zero of the workbook's
**default font**, not in pixels. This product converts that count with a flat seven
pixels a character, which is the width of a zero in eleven point Calibri. Any workbook
whose default font is something else gets columns that are too narrow, and text clips
there that fits in Excel.

`a private sample workbook` sets font 0 to `sz 10, Verdana`, and its column B asks for `width="22.75"`:

```
the file   22.75 zeros of Verdana at 10pt
we draw    164 px   (22.75 * 7 + 5)
Excel      ~187 px  (22.75 * 8 + 5)
LibreOffice 219 px
```

So `Value from the same page` in B5 of the Formula sheet, which fits on one line in both
other applications, draws as `Value from the same p`. Every column of every sheet of
that file is about fifteen percent too narrow, and the charts and pictures anchored to
cells are placed with the same numbers.

## What Changes

- A column's width in pixels is computed from the zero of the workbook's default font.

This is a defect against a requirement the spec already makes:

> **When** a column carries a width the file sets **then** the grid draws it at that width

No requirement moves, so the change carries `skip_specs`. It restores that requirement for
a workbook whose default font is not eleven point Calibri, which today is every workbook
that is not the modern default.

## Routing

0. **Does observable behavior change?** It changes back to what the spec already says: a
   column sized 22.75 is drawn 22.75 characters wide in the file's own font.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook whose default font is Verdana 10
   and whose column asks for 22.75 draws a wider column than the same workbook with no
   default font, and the number is the one the arithmetic gives.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/model/metrics.ts` is new and holds the one conversion, because the modern reader
  and the legacy reader both need it.
- `src/xlsx/read.ts` and `src/xls/read.ts` call it instead of their own arithmetic.
- `CHANGELOG.md` gains an entry, because a reader will see wider columns.
- No dependency is added.
