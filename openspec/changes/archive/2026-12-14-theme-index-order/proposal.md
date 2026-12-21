# A theme index means what the spacing sheet says it means (L0)

## Why

A workbook names a theme colour by number, and the numbering starts at the background, not
at the darkest ink:

```
0  Background 1   (light 1)     our palette index 1
1  Text 1         (dark 1)      our palette index 0
2  Background 2   (light 2)     our palette index 3
3  Text 2         (dark 2)      our palette index 2
4..9  accents, 10 and 11 the two link colours
```

Our palette is built in the theme part's own order, which is dark 1, light 1, dark 2,
light 2. Sending the file's number straight into that array swaps the first four: a cell
that asks for **Text 1**, which is black, gets **light 1**, which is white.

`a private workbook` writes `<color theme="1"/>` on every font, so the whole sheet
draws in white ink where LibreOffice and Excel draw black. The four accents are unaffected
because 4 and up line up in both orders.

This is a defect against the requirement that a cell draws the colour the file gives it.

## What Changes

- A theme index is translated to the palette entry the file's numbering names.

## Routing

0. **Does observable behavior change?** It changes back to what the spec already says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: index 1 resolves to the dark colour and index 0
   to the light one.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/xlsx/theme.ts` and the two assertions that had recorded the swap.
- `CHANGELOG.md` gains a clause on the theme-colour line.
