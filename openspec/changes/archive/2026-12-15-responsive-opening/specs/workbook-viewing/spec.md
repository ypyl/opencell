## ADDED Requirements

### Requirement: Opening a workbook keeps the page responsive

While the product reads a chosen workbook, it SHALL keep the page interactive and SHALL show
that the workbook is opening. A workbook within the product's limits SHALL open without
freezing the page, and choosing another workbook before the first finishes SHALL open the
newer choice.

#### Scenario: shows that a workbook is opening while it reads
- **WHEN** the user chooses a workbook whose read takes noticeable time
- **THEN** the page shows that the workbook is opening while it is read

#### Scenario: keeps the page interactive while a large workbook opens
- **WHEN** the user chooses a large workbook within the product's limits
- **THEN** the page stays interactive while the workbook is read and shows the first sheet
  when the read finishes

#### Scenario: opens the newer workbook when another is still opening
- **WHEN** the user chooses another workbook before the first one finishes opening
- **THEN** the newer workbook opens and the first one does not replace it
