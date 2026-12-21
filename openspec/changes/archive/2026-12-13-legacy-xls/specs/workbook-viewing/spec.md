## ADDED Requirements

### Requirement: A legacy workbook opens like a modern one

The product SHALL open a workbook in the legacy format and show its sheets, cell
values, appearance, number formats, merged ranges, column widths, row heights and
frozen panes, as it does for the modern format. It SHALL tell the two formats
apart by reading the file rather than by trusting its extension.

#### Scenario: shows the cells of a legacy workbook
- **WHEN** a legacy workbook is opened
- **THEN** its sheets are listed and each value appears at its own row and column

#### Scenario: shows a legacy workbook's number formats
- **WHEN** a legacy cell holds a date the file formats as a date
- **THEN** the grid shows that date, not the number the file stores

#### Scenario: shows a legacy workbook's merged range and frozen rows
- **WHEN** a legacy workbook merges a range and freezes its first rows
- **THEN** the range draws as one cell and those rows stay in view while the sheet scrolls

### Requirement: A file that only looks like a workbook is refused

The product SHALL refuse a file that carries a spreadsheet extension but is not a
workbook, and the message SHALL say what the file appears to be.

#### Scenario: refuses an HTML table saved with a spreadsheet extension
- **WHEN** a file whose contents are an HTML table is opened
- **THEN** it is refused with a message saying the file is not a workbook

### Requirement: An unreadable legacy workbook says why

The product SHALL refuse an encrypted legacy workbook with a message saying it is
encrypted, and SHALL refuse one older than Excel 97 with a message naming that
version.

#### Scenario: refuses an encrypted legacy workbook
- **WHEN** a legacy workbook is password protected
- **THEN** it is refused and the message says the workbook is encrypted

#### Scenario: refuses a workbook older than Excel 97
- **WHEN** a legacy workbook declares a version before Excel 97
- **THEN** it is refused and the message names the version
