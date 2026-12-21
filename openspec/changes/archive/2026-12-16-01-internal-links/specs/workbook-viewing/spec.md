# Spec Delta

## ADDED Requirements

### Requirement: An internal link opens the sheet and cell it names

The product SHALL draw a cell whose hyperlink points to a cell in the same
workbook as a link, and when followed SHALL switch to the named visible sheet,
select the named cell and bring it into view. It SHALL accept a quoted sheet
name in the target and SHALL draw a link that names an unknown or hidden
sheet, or a cell outside the sheet, as plain text.

#### Scenario: follows a link to another sheet
- **WHEN** a cell carries an internal link to a cell on another visible sheet
- **THEN** following it switches to that sheet, selects that cell and brings it into view

#### Scenario: follows a link on the same sheet
- **WHEN** a cell carries an internal link to another cell on the same sheet
- **THEN** following it selects that cell and brings it into view without leaving the sheet

#### Scenario: accepts a quoted sheet name in an internal link
- **WHEN** an internal link names a sheet with spaces using a quoted name
- **THEN** following it opens that sheet's cell

#### Scenario: leaves a link to an unknown or hidden sheet as plain text
- **WHEN** an internal link names a sheet that does not exist or is hidden
- **THEN** the cell draws as plain text and following it changes nothing

#### Scenario: leaves a link to a cell outside the sheet as plain text
- **WHEN** an internal link names a row or column beyond the sheet's grid
- **THEN** the cell draws as plain text
