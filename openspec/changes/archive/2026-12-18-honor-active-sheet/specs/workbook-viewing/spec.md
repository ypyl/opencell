## MODIFIED Requirements

### Requirement: A workbook is opened from the user's device

The product SHALL let a user choose a workbook from their device and display the
sheet the workbook marks as active, falling back to its first visible sheet when
the file names none or names a hidden sheet. It SHALL NOT send the file, or
anything read from it, over the network.

#### Scenario: shows the active sheet a workbook names
- **WHEN** the user chooses a workbook whose file marks a visible sheet as active
- **THEN** that sheet's cells appear in the grid

#### Scenario: falls back to the first visible sheet when the active sheet is hidden
- **WHEN** a workbook's file marks a hidden sheet as active
- **THEN** the first visible sheet's cells appear in the grid

#### Scenario: shows the first sheet of a chosen workbook
- **WHEN** the user chooses a workbook with one visible sheet
- **THEN** that sheet's cells appear in the grid

#### Scenario: reports a file that is not a workbook
- **WHEN** the user chooses a file the product cannot read as a workbook
- **THEN** the product shows a message and no grid

#### Scenario: sends no part of the workbook over the network
- **WHEN** a workbook is opened
- **THEN** no network request carries its name, its bytes, or a cell value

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
- **THEN** the page stays interactive while the workbook is read and shows the active sheet, or the first visible sheet when none is named, when the read finishes

#### Scenario: opens the newer workbook when another is still opening
- **WHEN** the user chooses another workbook before the first one finishes opening
- **THEN** the newer workbook opens and the first one does not replace it

### Requirement: A host application can embed the workbook viewer

The product SHALL be usable inside a host application as a viewer that accepts a workbook
file supplied by the host. The viewer SHALL read that file itself and SHALL display the
sheet the workbook marks as active, falling back to its first visible sheet when the file
names none or names a hidden sheet. The viewer SHALL show its opening state, error
messages and notices, the selected-cell name and value bar, the grid, and the bottom bar
with sheet tabs and zoom controls.

#### Scenario: shows the active sheet of a file supplied by the host
- **WHEN** a host supplies a workbook file whose file marks a visible sheet as active
- **THEN** that sheet's cells appear in the grid

#### Scenario: shows the first sheet of a file supplied by the host
- **WHEN** a host supplies a workbook file with one visible sheet
- **THEN** the first visible sheet's cells appear in the grid

#### Scenario: shows the sheet tabs and zoom controls inside the embedded viewer
- **WHEN** a host supplies a workbook file to the embedded viewer
- **THEN** the bottom bar shows the sheet tabs and the zoom controls

#### Scenario: shows an error inside the embedded viewer when the supplied file cannot be read
- **WHEN** the host supplies a file that is not a workbook
- **THEN** the viewer shows its error message and no grid

#### Scenario: shows that the supplied file is opening while it is read
- **WHEN** the host supplies a workbook whose read takes noticeable time
- **THEN** the viewer shows that the file is opening while it is read

### Requirement: The embedded viewer follows the file its host supplies

The embedded viewer SHALL reset to the file its host supplies when that file changes or is
removed, SHALL ignore a read whose file has been replaced, and SHALL show an empty state
while no file is supplied.

#### Scenario: opens the newer file when the host supplies another before the first is read
- **WHEN** the host supplies another file before the first file finishes opening
- **THEN** the newer file opens and the first one does not replace it

#### Scenario: shows the empty state when the host supplies no file
- **WHEN** the host supplies no file to the embedded viewer
- **THEN** the viewer shows its empty state and no grid

#### Scenario: resets edits and zoom when the host supplies another file
- **WHEN** the host supplies a second file after an edit and a zoom change in the first
- **THEN** the viewer shows the second file's active sheet, or its first visible sheet when it names none, at its own zoom with no edit carried over
