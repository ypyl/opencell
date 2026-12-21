## MODIFIED Requirements

### Requirement: The sheet tabs sit below the grid

The product SHALL draw the sheet tabs below the grid, where a workbook puts them, SHALL
keep them usable when the grid is tall, and SHALL keep the tabs on one line, scrolling
them horizontally when they do not all fit rather than wrapping them onto another line.

#### Scenario: draws the sheet tabs below the sheet
- **WHEN** a workbook with more than one sheet is open
- **THEN** the tabs are drawn below the grid rather than above it

#### Scenario: keeps the sheet tabs on one line when they do not all fit
- **WHEN** a workbook has more sheets than fit across the strip
- **THEN** the tabs draw on one line inside a scroller rather than wrapping to a second line
