# Design

## Resolving a style

`readTables` already receives the workbook theme. Add a pure resolver in
`src/xlsx/tables.ts` that takes the `tableStyleInfo/@name` and the theme and
returns `{ headerFill, headerColor, headerBold, bandFill, bandAltFill }` or
null.

The theme palette holds dark 1 at index 0, light 1 at index 1, and accents 1 to
6 at indices 4 to 9. `resolveColor` already exposes them; `tintColor` already
matches the Office lighter/darker tints (verified against LibreOffice's
rendering of all sixty built-in names).

| Family | Numbers | Header | Rows |
|---|---|---|---|
| Light 1-7 | accent = number - 1 | no fill; dark accent paper text, bold | first band is the accent tinted 0.8, alternating none |
| Light 8-14 | accent = number - 8 | accent fill, white bold text | no fill |
| Light 15-21 | accent = number - 15 | no fill, black bold text | first band tinted 0.8, alternating none |
| Medium 1-7 | accent = number - 1 | accent fill, white bold text | first band tinted 0.8, alternating none |
| Medium 8-14 | accent = number - 8 | accent fill, white bold text | bands tinted 0.6 then 0.8 |
| Medium 15-21 | accent = number - 15 | accent fill, white bold text | first band is light ink tinted 0.85, alternating none (number 15 has none) |
| Medium 22-28 | accent = number - 22 | accent tinted 0.8, black bold text | bands tinted 0.6 then 0.8 |
| Dark 1-7 | accent = number - 1 | black fill, white bold text | accent darkened 25% then the accent |
| Dark 8-11 | accent pairs 0/1, 2/1, 4/3, 6/5 | black or even accent fill, white regular text | odd accent tinted 0.6 then 0.8 |

For the black/white slots the tints follow Office's grey ramp: light ink is
tinted 0.85 for the light band and 0.65 for the dark band; black accents use
0.25/0.45 where the coloured accents use -0.25/full.

Header `dxf` fields keep precedence when present; bands come from the resolved
style when it is one, otherwise from the old dxf fallback. `showRowStripes="0"`
turns both band fills off.

## Model and drawing

`SheetTable` gains `bandAltFill: string | null` alongside `bandFill`. A table's
first data row is offset 1 and its second offset 2; `tableFill` checks odd rows
against `bandFill` and even rows against `bandAltFill`, so one-tone styles leave
even rows empty and two-tone styles colour both.

## Tests

`tables.test.ts` covers the reader: Medium 3 with no dxf, Medium 9 two-tone
bands, Light 9 header without bands, a theme with changed accents, and the
header override. `Table.test.tsx` covers the rendered backgrounds for both
bands.
