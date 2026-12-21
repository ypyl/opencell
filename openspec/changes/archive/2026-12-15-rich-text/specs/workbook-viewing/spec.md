## ADDED Requirements

### Requirement: A cell of several runs draws each run as the file states it

The product SHALL draw a cell whose string is made of several runs with the weight, slant,
underline, strike, size and colour each run states, on top of the cell's own style, and
SHALL draw a cell of one run as a single piece of text.

#### Scenario: draws each run of a cell in the font that run states
- **WHEN** a cell's string holds one bold red run and one plain run
- **THEN** the first part draws bold and red and the second draws plain

#### Scenario: draws a plain string as one piece of text
- **WHEN** a cell's string has one run
- **THEN** it draws as it did before, in the cell's own style
