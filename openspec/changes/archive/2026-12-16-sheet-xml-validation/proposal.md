# Malformed sheet XML is refused (L0)

## Why

The streaming sheet scanner replaced the DOM parser for worksheet rows and cells. It
validated row and cell tags but left text entities and inline-string markup to regexes,
so files the DOM parser used to refuse now opened with wrong or missing data:
`<v>a &bogus; b</v>` displayed the literal entity text, and
`<is><t>broken</is>` silently dropped the cell.

This is a defect against **A file beyond the limits is refused, never shown in part**,
scenario **shows no partial sheet when a part cannot be read**: a malformed sheet part is
refused instead of producing a partial sheet.

## What Changes

- Decode XML text strictly: an unknown or malformed entity, a raw `<` outside CDATA, or an
  invalid character reference fails as not valid XML.
- Validate the markup inside an inline string (`<is>...</is>`) for balanced tags, quoted
  attributes and valid entities before it is turned into runs.
- Add tests that both malformed forms are refused by the reader.

## Routing

0. **Does observable behavior change?** It restores the refusal of malformed sheet XML that
   the DOM parser gave before the streaming scanner.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests with an unknown entity and with
   malformed inline markup reject as not valid XML.
3. **Does anything outside the change depend on it?** No.
