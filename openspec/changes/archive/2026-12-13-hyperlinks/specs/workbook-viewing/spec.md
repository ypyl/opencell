## ADDED Requirements

### Requirement: A linked cell draws as a link

The product SHALL draw a cell the file marks as a link in a way that shows it can be
followed, and SHALL open the target in a new tab when it is followed.

#### Scenario: draws a linked cell as a link
- **WHEN** a cell carries an `https` target
- **THEN** it draws as a link that opens in a new tab

#### Scenario: opens the target in a new tab
- **WHEN** the user follows a link
- **THEN** the tab it opens cannot reach back through the opener

### Requirement: Only a safe scheme becomes a link

The product SHALL make a cell clickable only when its target uses `http`, `https` or
`mailto`, and SHALL draw any other target as plain text so the cell keeps its value.

#### Scenario: refuses a target with another scheme
- **WHEN** a cell carries a `javascript:` target
- **THEN** the cell draws as plain text and nothing is clickable
