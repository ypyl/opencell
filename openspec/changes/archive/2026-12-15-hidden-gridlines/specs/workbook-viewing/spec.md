## ADDED Requirements

### Requirement: A sheet draws gridlines only when its file shows them

The product SHALL draw the grid ruling between cells of a sheet whose view shows gridlines,
and SHALL draw a sheet whose view hides them without that ruling, leaving the borders the
file sets on its cells in place.

#### Scenario: draws a sheet with hidden gridlines without them
- **WHEN** a sheet's view hides its gridlines
- **THEN** its cells draw without the grid ruling

#### Scenario: keeps the gridlines a sheet shows
- **WHEN** a sheet's view leaves gridlines shown
- **THEN** its cells draw with the grid ruling
