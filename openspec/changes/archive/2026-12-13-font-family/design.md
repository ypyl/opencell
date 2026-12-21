# Design

## One field

`ResolvedStyle` gains `family: string | null`. It is a resolved value like every
other field, so the interning already in place dedupes it and a sheet with two fonts
holds two styles rather than one per cell.

## Reading it

- `.xlsx`: `<font><name val="Calibri"/></font>`. The attribute is the family, and
  its absence means the workbook's default, which is the interface font.
- `.xls`: the `FONT` record carries a short Unicode string at offset 14, the same
  length-and-flags form a sheet name uses, so the reader reuses `byteString`.

## Drawing it

```
fontFamily: style.family ? `"${style.family}", sans-serif` : undefined
```

The quotes matter: a family with a space in it is two CSS identifiers without them.
The trailing fallback matters more: a machine without Calibri still has to draw
something, and CSS does that silently, which is exactly the behaviour the spec asks
for.

Nothing is downloaded. A workbook that names a licensed font draws in whatever the
machine substitutes, which is what Excel does too, and is the reason a bundled font
would be a licensing problem rather than a feature.

## Not done

The theme's major and minor fonts, rich text runs with their own fonts, and Excel's
font substitution table.
