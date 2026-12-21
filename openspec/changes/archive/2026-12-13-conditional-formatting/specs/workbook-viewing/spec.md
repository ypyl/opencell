## ADDED Requirements

### Requirement: A rule that compares a value styles the cells it matches

The product SHALL apply a rule that compares a cell's value against a number to the
cells in the rule's range that satisfy the comparison, and SHALL leave every other
cell unchanged.

#### Scenario: styles a cell whose value is above the rule's threshold
- **WHEN** a rule marks cells greater than ten with a red fill
- **THEN** a cell holding twenty draws with that fill

#### Scenario: leaves a cell whose value does not satisfy the rule unchanged
- **WHEN** the same rule applies to a cell holding five
- **THEN** that cell draws as it would without the rule

### Requirement: A rule that matches text styles the cells it matches

The product SHALL apply a rule that matches text to the cells in its range whose text
contains, begins with or ends with the given phrase.

#### Scenario: styles a cell that contains the rule's text
- **WHEN** a rule marks cells containing "overdue" with bold text
- **THEN** a cell holding "Invoice overdue" draws bold

### Requirement: A colour scale shades a value between its ends

The product SHALL shade each value in a colour-scaled range between the scale's first
colour at the lowest value and its last colour at the highest.

#### Scenario: gives the lowest value the scale's first colour
- **WHEN** a two-colour scale runs from white to red over a range
- **THEN** the smallest value in the range draws in white

#### Scenario: gives a value between them a shade between the two
- **WHEN** a value sits halfway between the smallest and the largest
- **THEN** its fill is a colour between the scale's two ends

### Requirement: A rule the product does not understand changes nothing

The product SHALL ignore a rule it cannot read, and SHALL draw the cells in its range
exactly as it would without it.

#### Scenario: leaves a cell alone under a rule it cannot read
- **WHEN** a range carries a data bar, which this product does not draw
- **THEN** its cells draw as they would with no rule at all
