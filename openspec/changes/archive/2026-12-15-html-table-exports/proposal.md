# Open Excel's HTML table exports (L1)

## Why

`an HTML export` and `a legacy OLE2 workbook` are Excel 2003 HTML exports saved with an `.xls`
extension: their bytes start with `<html>` and carry one `<table>`. LibreOffice imports
the table as a sheet; this product refuses them as "an HTML table with a spreadsheet
extension".

The refusal was deliberate, but the user wants these files opened. The Excel HTML format
already gives us the table cells, inline and class styles, links, merged spans, column
widths, row heights, worksheet name, and whether gridlines are displayed.

## What Changes

- `readWorkbook` recognises an HTML document containing a table and reads it as a workbook
  instead of refusing it.
- A new HTML table reader builds the sheet: worksheet name from the `x:ExcelWorksheet`
  metadata, cell text and line breaks, anchors as cell links, fills/fonts/alignment/wrap
  from the HTML style rules and inline styles, colspan/rowspan as merged ranges, row
  heights, column widths, hidden rows, and the gridlines flag.
- HTML documents with no table stay refused, and plain text or other non-workbook files stay
  refused with a message saying what the file is.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the refusal requirement drops the HTML table export case and keeps
  refusal for non-workbook files; a new requirement opens Excel HTML table exports with
  their names, text, links, styles, spans, sizes and gridlines.

## Impact

- `openspec/specs/workbook-viewing/spec.md` removes one requirement and adds two
  requirements with four scenarios.
- `src/read.ts` detects an HTML table and calls a new `src/html/read.ts` reader; no
  dependency is added.
- `CHANGELOG.md` gains a line. Tests move the old HTML refusal test to the new behaviour
  and add unit and corpus tests for the HTML reader.

## Routing

0. **Does observable behavior change?** Yes: HTML table exports that were refused now open
   as styled sheets.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests for the parsed cells, styles,
   links, merges, sizes, metadata and refusal, plus the two HTML fixtures in the corpus.
3. **Does anything outside the change depend on it?** No dependency or external contract;
   the product spec's refusal rule is updated with the change.

## Out of scope

- VML drawings, scripts, external objects and images in HTML exports.
- CSS layout beyond the cell style properties read here (at-rules, complex selectors,
  borders and number formats beyond displaying the exported text).

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/html-table-exports/specs/workbook-viewing/spec.md sha256:411319efb840d3324950db90022b04485fbae785f86036e4f667bf1d267e459f
- Artifact: openspec/changes/html-table-exports/proposal.md sha256:28df54bbae6bc1acce5386ba37117aed44661e9466341ee9767659fa5a9c1823
- Words: "(none)"
