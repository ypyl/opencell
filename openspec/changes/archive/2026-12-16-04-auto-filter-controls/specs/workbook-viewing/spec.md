# Spec Delta

## ADDED Requirements

### Requirement: An auto-filter lets the user hide rows by a column value

The product SHALL mark each header cell of a sheet's auto-filter range with a
filter control. The control SHALL list the distinct values in that column's
data rows, choosing a value SHALL hide the data rows whose cell in that column
does not equal the choice, and choosing All SHALL restore every row. Rows
outside the range and the header row SHALL stay visible.

#### Scenario: marks the headers an auto-filter covers
- **WHEN** a sheet defines an auto-filter over a header row and data rows
- **THEN** each header cell in the range draws a filter control

#### Scenario: hides rows that do not match the chosen value
- **WHEN** the user chooses a value from a column's filter control
- **THEN** only data rows holding that value in that column stay visible

#### Scenario: restores every row when the filter is cleared
- **WHEN** the user chooses All after filtering a column
- **THEN** every data row is visible again

#### Scenario: leaves a sheet without an auto-filter unchanged
- **WHEN** a sheet defines no auto-filter
- **THEN** no filter control is drawn and every row draws as before
