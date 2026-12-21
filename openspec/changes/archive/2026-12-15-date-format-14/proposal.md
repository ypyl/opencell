# The built-in short date draws as the machine's short date (L0)

## Why

Built-in number format 14 is not a pattern in the file. The file says `numFmtId 14` and the
spreadsheet fills in its own short date for the machine's language; in English that is
`m/d/yyyy`.

We had mapped it to a fixed `mm-dd-yy`, so `a private workbook` and `a second private workbook`, Export `M2`
and `R2`, draw `01-01-23` where LibreOffice draws `1/1/2023`.

This is a defect against the requirement that a number shows the way the file formats it.

## What Changes

- Built-in format 14 draws as `m/d/yyyy`, the short date of the English locale this product
  formats in.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a serial with `numFmtId` 14 draws `1/1/2023`.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- One entry in `src/xlsx/styles.ts` and one test. `CHANGELOG.md` gains a clause.
