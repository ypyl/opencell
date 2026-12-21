## ADDED Requirements

### Requirement: A workbook with external links says they are not updated

The product SHALL tell the user when a workbook carries external links, and SHALL
say that the linked values are shown as stored rather than updated.

#### Scenario: tells the user when a workbook carries external links
- **WHEN** a workbook carries external references
- **THEN** the viewer shows a notice that external links are not updated

#### Scenario: keeps the notice on every sheet
- **WHEN** the user switches sheets in a workbook with external references
- **THEN** the external-link notice remains shown

#### Scenario: shows no external-link notice without external references
- **WHEN** a workbook carries no external references
- **THEN** the viewer shows no external-link notice
