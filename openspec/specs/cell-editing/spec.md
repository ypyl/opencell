# cell-editing Specification

## Purpose

TBD - created by archiving change edit-a-cell. Update Purpose after archive.

## Requirements

### Requirement: A cell is selected and the selection moves

The product SHALL show which cell is selected, SHALL move the selection with the
arrow keys, and SHALL scroll the sheet so that a cell the selection moves to is in
view.

#### Scenario: shows which cell is selected
- **WHEN** the user clicks a cell
- **THEN** that cell is drawn as selected

#### Scenario: moves the selection with the arrow keys
- **WHEN** the user presses the right and down arrow keys
- **THEN** the selection moves one column and then one row

#### Scenario: scrolls the selected cell into view
- **WHEN** the selection moves to a cell outside the visible area
- **THEN** the sheet scrolls until that cell is visible

### Requirement: Typing changes a cell and the change is committed

The product SHALL let a user replace the value of the selected cell by typing, and
SHALL commit the change when Enter or Tab is pressed, moving to the next cell down
or to the right.

#### Scenario: replaces a cell value when the user types and presses Enter
- **WHEN** the user types a word into a selected cell and presses Enter
- **THEN** the cell shows that word and the selection moves down one row

#### Scenario: moves to the next cell when the user presses Tab
- **WHEN** the user types a word and presses Tab
- **THEN** the cell shows that word and the selection moves right one column

### Requirement: An edit can be cancelled

The product SHALL leave the cell as it was when the user presses Escape during an
edit.

#### Scenario: keeps the old value when the user presses Escape
- **WHEN** the user types into a selected cell and presses Escape
- **THEN** the cell shows the value it held before

### Requirement: A formula cell cannot be edited

The product SHALL refuse to change a cell whose value comes from a formula, and
SHALL say why.

#### Scenario: refuses to edit a cell that holds a formula
- **WHEN** the user tries to type into a cell whose value came from a formula
- **THEN** no editor opens and the cell keeps its value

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
