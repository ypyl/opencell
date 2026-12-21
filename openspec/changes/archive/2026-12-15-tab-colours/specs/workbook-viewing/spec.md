## ADDED Requirements

### Requirement: A sheet tab shows the colour the file gives it

The product SHALL draw on a sheet's tab the colour the file assigns to that sheet, and
SHALL draw a tab with no colour from the file as it draws the rest of its chrome.

#### Scenario: draws the colour the file gives a sheet tab
- **WHEN** a sheet names a tab colour
- **THEN** its tab draws that colour

#### Scenario: draws no colour for a tab the file leaves uncoloured
- **WHEN** a sheet names no tab colour
- **THEN** its tab draws with no colour of its own
