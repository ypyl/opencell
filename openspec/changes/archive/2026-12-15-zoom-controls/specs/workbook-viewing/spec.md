## ADDED Requirements

### Requirement: The reader can zoom the sheet in and out

The product SHALL offer controls in the bottom right corner of the sheet to zoom out and in
and SHALL show the percentage in effect; activating one SHALL redraw the sheet at the next
level in that direction, starting from the zoom the file saves.

#### Scenario: zooms the sheet in and out from the corner controls
- **WHEN** the user presses the zoom-in control and then the zoom-out control
- **THEN** the percentage shown rises and falls, and the cells draw larger and then smaller

#### Scenario: shows the zoom percentage in effect
- **WHEN** a sheet is open
- **THEN** the corner shows the percentage the sheet is drawn at
