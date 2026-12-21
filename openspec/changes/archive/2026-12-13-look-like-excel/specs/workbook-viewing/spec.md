## MODIFIED Requirements

### Requirement: Every value appears at its own row and column

The product SHALL show the value of every populated cell at the row and column
the file gives it, for text, numbers, booleans and error values. A value the file
formats SHALL show in that format, and the underlying value SHALL remain
available.

#### Scenario: shows text, numbers, booleans and errors where they belong
- **WHEN** a sheet holds each of the four value types
- **THEN** each value appears at its stored row and column with its own type

#### Scenario: shows nothing in a cell the file leaves empty
- **WHEN** a sheet has a gap between populated cells
- **THEN** the gap is empty and the cells after it keep their own positions

#### Scenario: shows a formula's stored result rather than its formula
- **WHEN** a sheet holds a cell with a formula and a stored result
- **THEN** the grid shows the stored result

## ADDED Requirements

### Requirement: A cell keeps the appearance the file gives it

The product SHALL draw each cell with the appearance the file assigns: font
weight, italic, underline, strikethrough, font size, text colour, background
fill, the borders the file sets and not the ones it does not, and horizontal and
vertical alignment.

#### Scenario: draws a bold filled cell the way the file describes it
- **WHEN** a cell carries a bold font and a solid background
- **THEN** it draws bold on that background

#### Scenario: draws only the borders the file sets
- **WHEN** a cell carries a bottom border and no other
- **THEN** it draws a bottom border and no other side

#### Scenario: keeps a cell readable when a colour cannot be resolved
- **WHEN** a cell carries a colour the product cannot resolve
- **THEN** the cell still draws, in the default colour

### Requirement: A number shows the way the file formats it

The product SHALL show a formatted number as the file's format describes:
decimals, thousands separators, percentages, currency, and dates and times. A
format the product does not understand SHALL show the value the file stores
rather than showing nothing.

#### Scenario: shows a date as a date rather than its serial number
- **WHEN** a cell holds a date and the file gives it a date format
- **THEN** the grid shows that date, not the number the file stores

#### Scenario: shows a percentage and a currency amount
- **WHEN** a cell holds a formatted percentage and another holds a currency
- **THEN** each shows with its sign and its symbol

#### Scenario: shows the stored value when the format cannot be read
- **WHEN** a cell carries a format the product does not understand
- **THEN** the grid shows the value the file stores

### Requirement: Columns and rows are sized by the file

The product SHALL size each column and row from the file, and SHALL use its own
default where the file states none.

#### Scenario: draws a column at the width the file gives it
- **WHEN** a column carries a width the file sets
- **THEN** the grid draws it at that width

#### Scenario: falls back to the default width for a column the file does not size
- **WHEN** a sheet holds more columns than the file sizes
- **THEN** every unsized column draws at the default width

### Requirement: Wrapped text wraps and its row grows

The product SHALL wrap a cell whose file asks for wrapping, inside the width of
its column, and SHALL draw all of the text by growing the row. A cell with
wrapping off SHALL stay on one line.

#### Scenario: wraps text inside its cell and grows the row
- **WHEN** a wrapped cell holds more text than fits on one line
- **THEN** the text continues on the next line and the row is tall enough to show it

#### Scenario: cuts text that does not wrap at the cell edge
- **WHEN** an unwrapped cell holds more text than fits
- **THEN** it draws on one line, cut at the edge of the cell

### Requirement: An unreadable appearance never hides data

A workbook whose style part cannot be read SHALL still open, with every cell drawn
in the default appearance. Appearance is not data, so losing it is recoverable
where refusing the file is not.

#### Scenario: opens a workbook with no style part at all
- **WHEN** a workbook carries no style part
- **THEN** it opens and every cell draws in the default appearance

#### Scenario: opens a workbook whose style part cannot be read
- **WHEN** the style part is present but cannot be parsed
- **THEN** the workbook opens, every cell draws in the default appearance, and the values are unchanged
