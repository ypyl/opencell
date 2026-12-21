# A column the file does not size is as wide as a spreadsheet's default (L0)

## Why

`a picture-heavy workbook` sizes only columns C, F, H and I. Every other column is
left to the default, and the file says nothing about what that default is, because a
workbook does not need to: the standard column is 8.43 characters of the default font.

This product used ninety-six pixels for any column the file does not size, which is half
again as wide as the sixty-four a standard column takes. Every photo on that sheet is
anchored across two default columns, so every photo drew 192 pixels wide where the file
means 128, and a portrait was stretched into a landscape frame.

```
default column, eleven point Calibri
  the standard   8.43 characters -> 64 px
  what we drew  96 px
```

This is a defect against the requirement that a column is drawn at the width the file gives
it, and against the one that a picture is drawn at the width its columns give it.

## What Changes

- A column the file does not size takes the standard width: `defaultColWidth` when the file
  states one, otherwise `baseColWidth`, otherwise 8.43 characters of the workbook's font.

## Routing

0. **Does observable behavior change?** It changes back to what the two requirements say.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a sheet that sizes nothing draws a column 64
   pixels wide, and a picture across two of them 128.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/xlsx/read.ts` only, plus four assertions in existing tests that had recorded the old
  width. `CHANGELOG.md` gains a clause.
