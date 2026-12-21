# A number rounds halves the way a spreadsheet rounds them (L0)

## Why

The formatter rounds by handing the scaled value to JavaScript's `toFixed`, which rounds the
binary double. A stored `1.1499999999999999` is slightly under 1.15 in binary, and a stored
`0.95` is slightly under 0.95, so both round down where Excel and LibreOffice round the
fifteen digit decimal value up.

`a private modern workbook`, four sheets, 44 cells:

```
a sheet!R5   1.1499999999999999  with format 0.0   LibreOffice 1.2   ours 1.1
a sheet!T5   0.95                with format 0.0   LibreOffice 1.0   ours 0.9
```

This is a defect against the requirement that a number shows the way the file formats it.

## What Changes

- A number is rounded to the format's decimals on its fifteen significant digit value, halves
  away from zero, the way a spreadsheet rounds them.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: 1.1499999999999999 and 0.95 at one decimal draw
   `1.2` and `1.0`, and a stored half at zero decimals draws away from zero.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/number/format.ts` and its tests. `CHANGELOG.md` gains a clause.
