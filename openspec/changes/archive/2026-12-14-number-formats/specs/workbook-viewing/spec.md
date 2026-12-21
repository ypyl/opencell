## MODIFIED Requirements

### Requirement: A number shows the way the file formats it

The product SHALL show a formatted number as the file's format describes:
decimals, thousands separators, percentages, currency, scientific notation, and
dates and times. A format the product does not understand SHALL show the value the
file stores rather than showing nothing.

#### Scenario: shows a date as a date rather than its serial number
- **WHEN** a cell holds a date and the file gives it a date format
- **THEN** the grid shows that date, not the number the file stores

#### Scenario: shows a percentage and a currency amount
- **WHEN** a cell holds a formatted percentage and another holds a currency
- **THEN** each shows with its sign and its symbol

#### Scenario: shows the stored value when the format cannot be read
- **WHEN** a cell carries a format the product does not understand
- **THEN** the grid shows the value the file stores

#### Scenario: shows a negative the way its own section writes it
- **WHEN** a format gives negative numbers a section of their own, such as brackets
- **THEN** the number draws that section, with no minus added on top of it

#### Scenario: shows a number in scientific notation
- **WHEN** a format asks for scientific notation
- **THEN** the number draws as a mantissa and an exponent
