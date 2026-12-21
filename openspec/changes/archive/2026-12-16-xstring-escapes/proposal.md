# OOXML hex escapes decode in sheet names and cell text (L0)

## Why

SpreadsheetML escapes a character outside XML's range as `_xHHHH_`, such as `_x000a_`
for a line break. The reader kept the escape literal, so `escape-unicode.xlsx` showed
`Line 1_x000D_` instead of line breaks, `60289.xlsx` showed `Rich Text_x000d_`, and
`xssf-enum.xltx.xlsx` listed the sheet name with `_x000a_` while LibreOffice showed a
line break.

This is a defect against **'Every value appears at its own row and column'** and
**'The sheets are listed and can be switched'** from the workbook-viewing spec: the
reader restores the stored text and sheet name the file encodes.

## What Changes

- Decode OOXML `_xHHHH_` escapes in shared strings, inline strings, cached text
  results and sheet names, once, so `_x005F_xHHHH_` remains a literal escape.
- Add workbook-reader tests for escaped cell text, a cached text result and a sheet name.

## Routing

0. **Does observable behavior change?** It restores the text and sheet name a workbook
   already promises to show.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: workbook-reader tests and the corpus files.
3. **Does anything outside the change depend on it?** No.
