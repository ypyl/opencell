## ADDED Requirements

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
