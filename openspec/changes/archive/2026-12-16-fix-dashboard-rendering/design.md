# Design

## Context

The viewer draws each cell with `cellStyle` in `src/ui/Grid.tsx` and sizes
wrapped rows in `growRow` in `src/xlsx/read.ts`. The dashboard workbook needs
three corrections along those paths:

- `readTest` in `src/xlsx/conditional.ts` reads `cellIs` operands only through
  `Number(formula)`, so `"Use"`, `"Don't Use"` and `"Pending Decision"` become
  `NaN` and the rules are dropped.
- `growRow` counts lines with `measureText` in the page body font and uses
  `Math.round(style.size * 1.35)` pixels per line, while `cellStyle` draws
  `line-height: 1.35` (a unitless multiplier of the pixel font size, much taller
  for 11pt Arial) and does not pass the cell's font family to the canvas
  measurer. Wrapped text overflows or is counted using the wrong face.
- `Grid` always renders a linked cell as an anchor with fixed `nowrap` and
  `#4c9aff`, regardless of the cell style's wrapping or colour, so a wrapped
  Runbook URL is truncated and a link's declared colour is ignored.

## Goals / Non-Goals

**Goals:**

- Apply `cellIs` equal and not-equal rules whose formula operand is a string as
  well as numeric `cellIs` comparisons, using the rule's existing dxf style.
- Make predicted wrapped line count and drawn line height agree, measured in the
  cell's font family and weight at its pixel size, so the row is tall enough.
- Render a linked cell with the cell's wrap setting (preserving line breaks and
  wrapping long URLs) and colour, keeping underline and safe target handling.

**Non-Goals:**

- Internal `location` hyperlinks (navigation between sheets), comments, data
  validation dropdowns, auto-filter controls, charts, or a general text layout
  engine.
- Changing public props, the package API or the sheet model beyond the
  conditional comparison operand accepting text.

## Decisions

- **Conditional comparison operand accepts text.** Extend the `compare` test's
  `value` to `number | string`. `readTest` parses each `<formula>` as a quoted
  string (unescaping doubled quotes) or a finite number; with no usable operand
  it skips the rule as before. `conditionalStyle` handles string operands for
  `equal` and `notEqual` by comparing lower-cased displayed text; numeric
  operators stay numeric-only. Alternative rejected: map `cellIs equal` to the
  existing `text` contains mode. Rejected because equality must not match
  substrings (`"Use"` must not match `"Don't Use"`).
- **One font stack helper.** Add `fontStack(family)` in `src/model/style.ts` to
  strip surrounding quotes and return `"Family", sans-serif`. `Grid.cellStyle`
  uses it and `defaultMeasure` accepts the same family so canvas measurement
  matches the CSS. HTML/XML font names like `&quot;Amazon Ember&quot;` stay
  usable.
- **Pixel line height from the style size.** `cellStyle` sets
  `lineHeight: Math.max(1, Math.round(style.size * 1.35)) * zoom` px, matching
  `growRow`'s integer line height. This aligns the drawn line box with the row
  height calculation and keeps zoom scaling consistent. Alternative rejected:
  changing `growRow` to use CSS's unitless 1.35 multiplier, which would make
  rows much taller than LibreOffice/Excel.
- **Measure with the cell font and account for cell borders.** Extend the
  measure callback's fourth argument with the style's font family (existing
  callers with three parameters remain valid); `growRow` passes
  `style.family`, and `defaultMeasure` builds the canvas font from it. Also
  subtract the cell's right/left border widths from usable width so wrapping
  matches the rendered content box. Available space stays at least 20px.
- **Linked cells use the same text styles as other cells.** Reuse the existing
  text-wrap style constants for linked text: `NOWRAP_TEXT` when the style does
  not wrap and `TEXT` (pre-wrap, anywhere) when it does. Set link colour to
  `inherit` so the cell's resolved font colour shows, while keeping
  `textDecoration: underline` and the existing target/rel attributes.

## Risks / Trade-offs

- **Text measured by canvas may differ by a pixel from CSS layout** — the
  available width subtracts padding and border and uses the same font stack and
  weight; the existing 4px bottom budget gives breathing room. Adding a small
  safety allowance (for example one line if measurement says it just fits) was
  rejected because it over-tall rows on ordinary text.
- **Rows become visibly taller** for multi-line cells, shifting where later
  rows land; that is the intended spreadsheet behavior and existing row
  virtualization recalculates heights.
- **Text equality comparison is case-insensitive**, matching Excel's text
  comparison; no locale folding beyond `toLowerCase`, as used by existing text
  rules.
