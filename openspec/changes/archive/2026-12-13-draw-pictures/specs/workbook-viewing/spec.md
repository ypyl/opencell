## ADDED Requirements

### Requirement: A picture the workbook carries is drawn where the file puts it

The product SHALL draw each picture the workbook anchors to a cell at that anchor,
at the size the file gives it, above the cells it covers.

#### Scenario: draws a picture where the file anchors it
- **WHEN** a workbook anchors a picture to a cell
- **THEN** the picture is drawn over that cell

#### Scenario: draws a picture at the size the file gives it
- **WHEN** a picture spans a known number of columns and rows
- **THEN** it is drawn at the width and height those columns and rows give it

### Requirement: A picture that cannot be drawn does not damage the sheet

The product SHALL skip a picture whose format it cannot draw, and SHALL draw the
rest of the sheet as if that picture were not there.

#### Scenario: skips a picture in a format the browser cannot draw
- **WHEN** a workbook carries a picture in a format the browser cannot render
- **THEN** the sheet opens with its cells and its other pictures intact
