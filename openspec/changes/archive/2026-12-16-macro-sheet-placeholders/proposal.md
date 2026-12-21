# Macro-sheet placeholders are skipped (L0)

## Why

Two public corpus workbooks that LibreOffice opens failed with `sheet Roll weeks macro has
no part` (`libreoffice/xlsm/tdf111974.xlsm`) and `sheet Module has no part`
(`apache-poi/spreadsheet/60825.xlsx`). Their workbook sheet lists include macro-sheet
placeholders (`<sheet ... r:id=""/>`) with no worksheet part; the reader treated the empty
id as a missing worksheet and refused the whole file.

This is a defect against **A workbook is opened from the user's device** and **Every value
appears at its own row and column**: the readable worksheets were never shown because a
macro-sheet placeholder has no part to read.

## What Changes

- Skip workbook sheet entries whose relationship id is absent or empty; a non-empty id
  whose target cannot be found is still refused.
- Add a reader test that a placeholder sheet is skipped and real sheets still open.

## Routing

0. **Does observable behavior change?** It restores opening macro-enabled workbooks that
   carry macro-sheet placeholders.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a reader test with a placeholder sheet and a
   real sheet.
3. **Does anything outside the change depend on it?** No.
