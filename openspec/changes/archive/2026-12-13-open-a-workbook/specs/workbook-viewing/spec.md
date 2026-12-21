## ADDED Requirements

### Requirement: A workbook is opened from the user's device

The product SHALL let a user choose a workbook from their device and display its
first sheet. It SHALL NOT send the file, or anything read from it, over the
network.

#### Scenario: shows the first sheet of a chosen workbook
- **WHEN** the user chooses a workbook with one visible sheet
- **THEN** that sheet's cells appear in the grid

#### Scenario: reports a file that is not a workbook
- **WHEN** the user chooses a file the product cannot read as a workbook
- **THEN** the product shows a message and no grid

#### Scenario: sends no part of the workbook over the network
- **WHEN** a workbook is opened
- **THEN** no network request carries its name, its bytes, or a cell value

### Requirement: Every value appears at its own row and column

The product SHALL show the stored value of every populated cell at the row and
column the file gives it, for text, numbers, booleans and error values.

#### Scenario: shows text, numbers, booleans and errors where they belong
- **WHEN** a sheet holds each of the four value types
- **THEN** each value appears at its stored row and column, unchanged

#### Scenario: shows nothing in a cell the file leaves empty
- **WHEN** a sheet has a gap between populated cells
- **THEN** the gap is empty and the cells after it keep their own positions

#### Scenario: shows a formula's stored result rather than its formula
- **WHEN** a sheet holds a cell with a formula and a stored result
- **THEN** the grid shows the stored result

### Requirement: The sheets are listed and can be switched

The product SHALL list the sheets the file marks visible, in the file's order,
and SHALL show the sheet the user selects.

#### Scenario: lists the visible sheets in the file's order
- **WHEN** a workbook holds three visible sheets
- **THEN** all three are listed in the order the file gives

#### Scenario: omits a hidden sheet from the list
- **WHEN** a workbook holds a sheet the file marks hidden
- **THEN** the hidden sheet is not listed

#### Scenario: shows the sheet the user selects
- **WHEN** the user selects another sheet
- **THEN** the grid shows that sheet's cells

### Requirement: A large sheet stays usable

The product SHALL open a sheet of one hundred thousand populated cells without
drawing every cell, and the row and column headers SHALL stay in view while the
sheet scrolls.

#### Scenario: opens a sheet of a hundred thousand cells without drawing every cell
- **WHEN** a workbook with a hundred thousand populated cells is opened
- **THEN** the number of cells in the page stays close to the number visible on screen

#### Scenario: keeps the row and column headers in view while scrolling
- **WHEN** the user scrolls a sheet away from its origin
- **THEN** the row and column headers stay visible and name the row and column at the edge

### Requirement: A file beyond the limits is refused, never shown in part

The product SHALL refuse a workbook that exceeds a documented limit, SHALL name
the limit in the message, and SHALL NOT show a partial sheet.

#### Scenario: refuses a workbook beyond a size or cell limit
- **WHEN** a workbook exceeds the size or cell limit
- **THEN** the product shows a message naming the limit and no grid

#### Scenario: refuses a part that declares an external entity
- **WHEN** a workbook part declares a document type with an external entity
- **THEN** the workbook is refused and no part of it is displayed

#### Scenario: shows no partial sheet when a part cannot be read
- **WHEN** one sheet of a multi-sheet workbook cannot be read
- **THEN** no sheet is shown and the message names the failure
