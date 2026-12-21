## REMOVED Requirements

### Requirement: A file that only looks like a workbook is refused

**Reason**: an HTML table saved with an `.xls` extension is an Excel HTML export this
product now opens; the remaining refusal is restated below.

**Migration**: the HTML refusal test is replaced by an HTML table reader test, and the
refusal test covers plain text instead.

## ADDED Requirements

### Requirement: A file that is not a workbook is refused

The product SHALL refuse a file that carries a spreadsheet extension and holds neither a
workbook nor an Excel HTML table export, and the message SHALL say what the file appears to
be.

#### Scenario: refuses a text file that is not a workbook
- **WHEN** a file carries a spreadsheet extension and holds plain text
- **THEN** it is refused with a message saying the file is not a workbook

### Requirement: An Excel HTML table export opens as a sheet

The product SHALL open an Excel HTML table export as a sheet with the worksheet name the
export records, its cell text and links, the fills, fonts and alignment its styles state,
its merged spans, its row heights and column widths, and its gridline visibility.

#### Scenario: opens an HTML table export as a sheet
- **WHEN** a file holds an Excel HTML table export
- **THEN** a sheet opens with the export's sheet name and its cell text

#### Scenario: draws the fills, fonts and links the HTML table states
- **WHEN** cells in the HTML table carry style rules and anchors
- **THEN** each cell draws its fill, font, alignment and link

#### Scenario: draws the spans and sizes the HTML table states
- **WHEN** cells carry colspan or rowspan and the table states row heights and column
  widths
- **THEN** the merged range draws and the rows and columns take those sizes

#### Scenario: hides the gridlines an HTML export hides
- **WHEN** the HTML export says gridlines are not displayed
- **THEN** the sheet draws without its own grid ruling
