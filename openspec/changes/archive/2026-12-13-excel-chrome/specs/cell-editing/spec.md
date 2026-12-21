## ADDED Requirements

### Requirement: The selected cell is named and its value readable

The product SHALL show the reference of the selected cell beside the grid, SHALL show
that cell's whole value in a bar whatever the width of the cell, and SHALL update both as
the selection moves.

#### Scenario: shows the reference of the selected cell
- **WHEN** the user selects the third column of the second row
- **THEN** the bar names it as C2

#### Scenario: shows the full text of the selected cell even when the cell clips it
- **WHEN** the selected cell holds text wider than its column
- **THEN** the bar shows the whole text

#### Scenario: follows the selection when it moves by keyboard
- **WHEN** the user moves the selection with an arrow key
- **THEN** the name and the value change to the cell the selection moved to

### Requirement: The sheet tabs sit below the grid

The product SHALL draw the sheet tabs below the grid, where a workbook puts them, and
SHALL keep them usable when the grid is tall.

#### Scenario: draws the sheet tabs below the sheet
- **WHEN** a workbook with more than one sheet is open
- **THEN** the tabs are drawn below the grid rather than above it
