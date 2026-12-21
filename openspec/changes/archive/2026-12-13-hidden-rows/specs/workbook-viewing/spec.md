## ADDED Requirements

### Requirement: Hidden rows and columns are not drawn

The product SHALL leave out a row or a column the file marks hidden, and SHALL NOT
draw any cell inside it.

#### Scenario: keeps a hidden row out of the grid
- **WHEN** a sheet hides a row that holds values
- **THEN** none of that row's cells is drawn

#### Scenario: keeps a hidden column out of the grid
- **WHEN** a sheet hides a column that holds values
- **THEN** none of that column's cells is drawn

### Requirement: The rows and columns that remain keep their own numbers

The product SHALL draw each remaining row and column with the number or letter the
file gives it, so the gap a hidden row leaves stays visible.

#### Scenario: numbers the rows after a hidden one as the file does
- **WHEN** a sheet hides its second row
- **THEN** the rows drawn are numbered 1, 3 and 4, and the third row sits where the second would have been
