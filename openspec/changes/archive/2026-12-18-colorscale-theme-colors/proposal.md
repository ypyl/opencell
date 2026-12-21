# Read theme colours on colour-scale stops (L0)

## Why

In `condformat_theme_color.xlsx` the `colorscale` sheet has a two-stop colour scale
whose `<color>` elements name `theme="7" tint="..."` and `theme="4" tint="..."` instead
of literal `rgb` values. OpenCell only reads `rgb` on colour-scale stops, drops both
stops, loses the rule, and leaves the values unfilled while LibreOffice shades them.

This restores the `workbook-viewing` requirement **A colour scale shades a value
between its ends** for theme-based scale colours.

## What Changes

- Resolve colour-scale stop colours with the same rgb/theme/indexed/tint resolution
  used by other appearance colours.
- Add a test proving a theme-tinted colour-scale stop keeps its resolved colour and
  the scale rule survives.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Theme-based colour-scale stops now shade values as the file asks.

## Impact

- `src/xlsx/conditional.ts` and `src/xlsx/conditional.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a colour scale the file
   declares must shade its values.
1. **Can it be undone easily?** Yes, one commit in the colour resolver.
2. **Can a machine prove it correct?** Yes: the theme-tint colour-scale test fails
   before the fix with no rule and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal conditional reader changes.
