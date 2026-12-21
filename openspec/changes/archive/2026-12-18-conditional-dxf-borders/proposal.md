# Draw conditional-format fills from bgColor and dxf borders (L0)

## Why

`tdf152581_bordercolorNotExportedToXLSX.xlsx` has a `cellIs notEqual ""`
conditional rule pointing at `dxf` 0. That dxf stores its pale-yellow fill in
`<patternFill><bgColor theme="7" tint="0.799..."/></patternFill>` and a thin
orange border in `<border>`. OpenCell applies the blue font colour but skips
both the fill and the border, while LibreOffice draws both around B2 and C3.

This restores the `workbook-viewing` requirement **A cell keeps the appearance
the file gives it** and **A rule that compares a value styles the cells it
matches** for dxf fragments written this way.

## What Changes

- In conditional `dxf` reading, fall back to `<bgColor>` when `<patternFill>`
  has no `<fgColor>`.
- Read `<border>` from `dxf` fragments, reusing the border-side parser from
  `styles.ts`, and include the conditional border in `ConditionalRule['style']`.
- Merge a conditional border with the cell's own border when rendering so
  unmentioned sides keep the cell's border.
- Add xlsx conditional tests for a bgColor fill and dxf border, and a grid test
  that draws the conditional border.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Conditional rules now draw the fill and border their dxf names.

## Impact

- `src/model/conditional.ts`, `src/xlsx/conditional.ts`, `src/xlsx/styles.ts`,
  `src/ui/Grid.tsx` and their tests.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a matching
   conditional rule must draw the appearance its dxf specifies.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a dxf with bgColor fill and border
   fails the model/rendering tests before the fix and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal conditional reader/grid rendering change.
