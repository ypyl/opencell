## ADDED Requirements

### Requirement: Long text runs over the empty cells beside it

The product SHALL draw an unwrapped text cell across the cells to its right while
they hold nothing, SHALL stop at the first cell that holds a value or at the edge of
the sheet, and SHALL keep a number or an error inside its own cell.

#### Scenario: runs a long text over the empty cells beside it
- **WHEN** a text cell holds more than its column shows and the cells to its right are empty
- **THEN** the text draws across those cells

#### Scenario: stops at the first cell that holds something
- **WHEN** the cell to the right of a long text holds a value
- **THEN** the text stops at that cell and is cut there

#### Scenario: leaves a number in its own cell
- **WHEN** a number is wider than its column and the cells to its right are empty
- **THEN** the number does not draw outside its own cell

## MODIFIED Requirements

### Requirement: Wrapped text wraps and its row grows

The product SHALL wrap a cell whose file asks for wrapping, inside the width of its
column, and SHALL draw all of the text by growing the row. A cell with wrapping off
SHALL keep its text on one line.

#### Scenario: wraps text inside its cell and grows the row
- **WHEN** a wrapped cell holds more text than fits on one line
- **THEN** the text continues on the next line and the row is tall enough to show it

#### Scenario: cuts text that does not wrap at the cell edge
- **WHEN** an unwrapped cell holds more text than fits and the cell beside it holds a value
- **THEN** it draws on one line, cut at its own edge
