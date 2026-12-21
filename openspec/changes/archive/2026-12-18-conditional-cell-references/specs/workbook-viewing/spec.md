## MODIFIED Requirements

### Requirement: A rule that compares a value styles the cells it matches

The product SHALL apply a rule that compares a cell's value against a number, another
cell's value, or its displayed text against a text value for equality or inequality,
to the cells in the rule's range that satisfy the comparison, and SHALL leave every
other cell unchanged.

#### Scenario: styles a cell whose value is above the rule's threshold
- **WHEN** a rule marks cells greater than ten with a red fill
- **THEN** a cell holding twenty draws with that fill

#### Scenario: leaves a cell whose value does not satisfy the rule unchanged
- **WHEN** the same rule applies to a cell holding five
- **THEN** that cell draws as it would without the rule

#### Scenario: styles a cell whose text equals the rule's text
- **WHEN** a rule marks cells equal to "Use" with a green fill
- **THEN** a cell holding "Use" draws with that fill

#### Scenario: styles a cell whose text does not equal the rule's text
- **WHEN** a rule marks cells not equal to "Use" with a yellow fill
- **THEN** a cell holding "Don't Use" draws with that fill

#### Scenario: styles a cell compared with another cell
- **WHEN** a rule marks a cell equal to a referenced cell with a green fill
- **THEN** a cell whose value equals the referenced cell draws with that fill
