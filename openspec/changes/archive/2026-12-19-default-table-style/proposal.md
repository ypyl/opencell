# Use the workbook default table style when a table names none (L0)

## Why

`autofilter-colors.xlsx` has a table whose `tableStyleInfo` omits `name`, and
its `styles.xml` carries `defaultTableStyle="TableStyleMedium2"`. LibreOffice
draws the default Medium 2 style's blue header fill with bold white text;
OpenCell ignores the default table style and leaves the header unstyled.

This restores the `workbook-viewing` requirement **A built-in table style
draws its colours from the theme**: the built-in default table style applies
when a table's style info names none.

## What Changes

- Read the workbook's `defaultTableStyle` from `styles.xml`.
- Use it for a table whose `tableStyleInfo` carries no style name, keeping
  explicit names and custom style fragments working as before.
- Add a reader test asserting the default Medium 2 header fill, white bold
  text and striped band.

## Routing

0. **Does observable behavior change?** No requirement moves: the table's
   built-in style colours now draw for the workbook's default table style.
1. **Can it be undone easily?** Yes. One commit removes the default-style
   fallback.
2. **Can a machine prove it correct?** Yes. The reader test asserts the
   Medium 2 header fill, white bold text and band colour resolved from the
   workbook default style.
3. **Does anything outside the change depend on it?** No package API or
   external system; the contract is the existing `workbook-viewing`
   requirement.
