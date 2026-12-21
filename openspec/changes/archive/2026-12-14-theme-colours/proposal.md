# A colour the file states as a theme index draws (L0)

## Why

A workbook can name a colour three ways: eight hex digits, an index into a fixed palette, or
an index into the workbook's theme with a tint. The third form is how every modern workbook
writes almost all of its formatting, and this product resolves it to nothing.

The theme palette is read into colours already, as `rgb(...)` strings, and the resolver sends
that string through the function that parses eight hex digits. Nothing matches, so every
theme colour returns null and the cell, border or font falls back to its default.

That is why `a private sample workbook`, Text sheet, row 4, draws white where the file asks for a
tinted accent:

```
C4, D4, E4    fillId 8   fgColor theme="5" tint="0.79998168889431442"
our model     fill: null
LibreOffice   a pale red panel behind "a noted cell"
```

The requirement is already in the spec: a cell draws the background fill and the colour the
file gives it. This restores it for the spelling most files use.

## What Changes

- A colour named by theme index resolves to the theme's own colour, tinted when the file asks.

## Routing

0. **Does observable behavior change?** It changes back to what the spec already says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a style whose fill is a theme colour with a tint
   resolves to the tinted theme colour rather than to nothing.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/xlsx/theme.ts` accepts either form the palette holds.
- `CHANGELOG.md` gains a line, because a reader will see colours that were missing.
- No dependency.
