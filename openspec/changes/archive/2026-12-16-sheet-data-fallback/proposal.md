# Unmatched sheet data falls back to the DOM rows (L0)

## Why

The responsive-opening design said a worksheet whose `<sheetData>` tag the scanner does not
recognise would fall back to the existing full DOM row walk. The code never implemented
that fallback, and the tag splitter was a regex that ended at the first `>`, even inside an
attribute value. A valid worksheet like `<sheetData note="1>2">` was split inside its open
tag and refused, and a worksheet with rows outside a matching `<sheetData>` opened empty
where the DOM reader showed them.

This is a defect against **Every value appears at its own row and column**: values the DOM
reader found are lost or refused because the worksheet's sheet-data tag did not match.

## What Changes

- Find the sheet-data open and close tags with quote-aware parsing, accepting a namespace
  prefix, self-closing form and whitespace in the close tag.
- Report whether a range was matched, and when no `<sheetData>` tag matches, read rows and
  cells from the parsed document as the old DOM reader did.
- Add tests for an attribute value containing `>` and for a worksheet whose rows are read
  by the DOM fallback.

## Routing

0. **Does observable behavior change?** It restores reading valid worksheets that the DOM
   reader accepted.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests cover the quoted `>` attribute and
   a sheet read through the DOM fallback.
3. **Does anything outside the change depend on it?** No.
