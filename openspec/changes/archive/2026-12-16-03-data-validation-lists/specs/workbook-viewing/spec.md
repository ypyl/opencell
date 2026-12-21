# Spec Delta

## ADDED Requirements

### Requirement: A cell with a list validation can be set to an allowed value

The product SHALL let a user choose from the list of allowed values a file
gives for the selected cell and SHALL apply the chosen value to that cell. A
cell outside the validation's range, or a cell without a list validation, SHALL
NOT show the list control. The list SHALL offer a blank choice only when the
file allows a blank.

#### Scenario: chooses one of the allowed values
- **WHEN** the selected cell carries a list validation
- **THEN** the viewer offers its allowed values and choosing one replaces the cell's value

#### Scenario: keeps a list matched to its range
- **WHEN** a list validation applies to several cells
- **THEN** each cell in the range offers the list and a cell outside the range does not

#### Scenario: offers a blank only when the file allows it
- **WHEN** one list validation allows a blank and another does not
- **THEN** only the first offers a blank choice
