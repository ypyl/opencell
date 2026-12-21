# An accounting format draws the space `_(` reserves and none for `* ` (L0)

## Why

An accounting format has two spacers. `_(` reserves the width of the character after it, so
it draws as one space. `* ` repeats a space to fill the rest of the column, and a text
renderer has no column to fill, so it draws nothing: LibreOffice shows the same.

Both were drawn as a space, so `_("$"* #,##0.00_)` with 2000 drew ` $ 2,000.00 ` where
LibreOffice draws ` $2,000.00 ` (`a private sample workbook`, Text `B8` and `D8`).

This is a defect against the requirement that a number shows the way the file formats it.

## What Changes

- `_(` draws one space; `* ` draws nothing.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: the currency format above draws ` $2,000.00 `.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- One function in `src/number/format.ts` and one test expectation. `CHANGELOG.md` gains a
  clause.
