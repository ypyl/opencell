## MODIFIED Requirements

### Requirement: Wrapped text wraps and its row grows

The product SHALL wrap a cell whose file asks for wrapping, and SHALL also wrap a
cell whose text carries a stored line break, inside the width of its column, and
SHALL draw all of the text by growing the row. A cell with wrapping off whose
text carries no stored line break SHALL keep its text on one line.

#### Scenario: wraps text inside its cell and grows the row
- **WHEN** a wrapped cell holds more text than fits on one line
- **THEN** the text continues on the next line and the row is tall enough to show it

#### Scenario: wraps text at a stored line break and grows the row
- **WHEN** a cell with wrapping off holds text with a stored line break
- **THEN** the text starts a new line at the break and the row is tall enough to show all of it

#### Scenario: cuts text that does not wrap at the cell edge
- **WHEN** an unwrapped cell holds more text than fits and the cell beside it holds a value
- **THEN** it draws on one line, cut at its own edge
