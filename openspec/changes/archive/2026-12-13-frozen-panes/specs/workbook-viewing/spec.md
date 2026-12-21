## ADDED Requirements

### Requirement: Frozen rows and columns stay in view

The product SHALL keep the rows and columns the file freezes in view while the
rest of the sheet scrolls, SHALL keep the row numbers and column letters aligned
with the cells they label across a frozen edge, and SHALL scroll the whole sheet
when the file freezes nothing.

#### Scenario: keeps frozen rows in view while scrolling down
- **WHEN** a sheet freezes its first row and the user scrolls far down
- **THEN** the first row is still drawn

#### Scenario: keeps frozen columns in view while scrolling right
- **WHEN** a sheet freezes its first column and the user scrolls far right
- **THEN** the first column is still drawn

#### Scenario: scrolls the whole sheet when the file freezes nothing
- **WHEN** a sheet freezes no row and the user scrolls far down
- **THEN** the first row is no longer drawn
