## ADDED Requirements

### Requirement: A merged range draws as one cell

The product SHALL draw a range the file merges as one cell spanning those rows
and columns, showing the value held by the first cell of the range, and SHALL NOT
draw the cells inside the range separately.

#### Scenario: draws a merged range as one cell showing its first value
- **WHEN** a sheet merges four cells and the first holds text
- **THEN** one cell spans all four and shows that text

#### Scenario: draws the cells around a merged range at their own place
- **WHEN** a sheet merges a range and holds values beside and below it
- **THEN** each of those values appears at its own row and column

#### Scenario: keeps showing a merged range while its first cell is out of view
- **WHEN** a tall merged range is scrolled so that its first row is above the window
- **THEN** the part of the merge still in the window draws with its value
