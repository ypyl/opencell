## MODIFIED Requirements

### Requirement: The selected cell is named and its value readable

The product SHALL show the reference of the selected cell beside the grid, SHALL show
that cell's whole value in a bar whatever the width of the cell, and SHALL update both as
the selection moves. The bar SHALL be one line tall by default, SHALL scroll through the
lines of a multi-line value with the up and down arrows when focused, and SHALL expand to
show several lines at once through a control of its own.

#### Scenario: shows the reference of the selected cell
- **WHEN** the user selects the third column of the second row
- **THEN** the bar names it as C2

#### Scenario: shows the full text of the selected cell even when the cell clips it
- **WHEN** the selected cell holds text wider than its column
- **THEN** the bar shows the whole text

#### Scenario: follows the selection when it moves by keyboard
- **WHEN** the user moves the selection with an arrow key
- **THEN** the name and the value change to the cell the selection moved to

#### Scenario: keeps a multi-line value one line tall by default
- **WHEN** the selected cell holds a value of several lines
- **THEN** the bar draws one line tall until it is expanded

#### Scenario: scrolls a multi-line value with the arrow keys
- **WHEN** the bar holds a value of several lines and the user presses the down arrow in it
- **THEN** the next line comes into view

#### Scenario: expands the value bar to show several lines
- **WHEN** the user activates the bar's expand control
- **THEN** the bar becomes taller than one line and the same control collapses it
