# Spec Delta

## ADDED Requirements

### Requirement: A cell with a comment shows it

The product SHALL mark a cell that carries a comment with a visible indicator
and SHALL make the comment's text, and its author when the file names one,
available when the user points at or focuses the indicator. A cell with no
comment SHALL draw unchanged.

#### Scenario: marks a cell that carries a comment
- **WHEN** a sheet cell carries a comment
- **THEN** that cell draws a note indicator while its value and style stay unchanged

#### Scenario: shows the comment text and author on the indicator
- **WHEN** the user points at or focuses a note indicator
- **THEN** the note's text and named author are shown

#### Scenario: opens a sheet whose comments part cannot be read
- **WHEN** a sheet's comments part is malformed or missing
- **THEN** the sheet still opens with its cells intact
