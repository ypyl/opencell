# Read x14 extended conditional formatting rules (L0)

## Why

`condFormat_cellis.xlsx` stores its cell-is conditional rules in the
`<x14:conditionalFormattings>` extension of the worksheet, with the range in an
`<xm:sqref>` child and the style in an inline `<x14:dxf>`. LibreOffice applies the
green fill to `A1`; OpenCell only reads standard `<conditionalFormatting sqref=...>`
blocks with a `dxfId` and leaves the cell plain.

This restores the `workbook-viewing` requirement **A rule that compares a value
styles the cells it matches** for rules written in the x14 extension.

## What Changes

- Read both standard and x14 `<conditionalFormatting>` blocks, taking the range from
  the `sqref` attribute or its `<sqref>` child.
- Use an inline `<dxf>` style when present, otherwise the styles part dxf id.
- Read `xm:f` formula children alongside standard formula elements.
- Factor dxf fragment parsing so inline and styles-part dxfs share one reader.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. x14 cell rules now style the cells they match like standard rules.

## Impact

- `src/xlsx/conditional.ts` and `src/xlsx/conditional.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a rule that compares a
   value must style the cells it matches.
1. **Can it be undone easily?** Yes, one commit in the conditional reader.
2. **Can a machine prove it correct?** Yes: an x14 block with an inline dxf test fails
   before the fix with no rule and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal conditional reader changes.
