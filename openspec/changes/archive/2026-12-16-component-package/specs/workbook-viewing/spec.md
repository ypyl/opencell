## ADDED Requirements

### Requirement: A host application can embed the workbook viewer

The product SHALL be usable inside a host application as a viewer that accepts a workbook
file supplied by the host. The viewer SHALL read that file itself and SHALL display its first
visible sheet. The viewer SHALL show its opening state, error messages and notices, the
selected-cell name and value bar, the grid, and the bottom bar with sheet tabs and zoom
controls.

#### Scenario: shows the first sheet of a file supplied by the host
- **WHEN** a host supplies a workbook file to the embedded viewer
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
- **THEN** the viewer shows the second file's first sheet at its own zoom with no edit carried over

### Requirement: The embedded viewer carries no open or save controls

The embedded viewer SHALL NOT contain a control to choose a file or save a workbook, SHALL
NOT expose a save operation, and SHALL keep cell edits in memory only.

#### Scenario: draws no open or save controls in the embedded viewer
- **WHEN** the host supplies a workbook to the embedded viewer
- **THEN** no control for choosing or saving a file is drawn

#### Scenario: keeps a cell edit in memory without a save control
- **WHEN** the user edits a cell in the embedded viewer
- **THEN** the cell shows the new value and no save control appears

### Requirement: The embedded viewer carries its own appearance

The embedded viewer SHALL draw its appearance and its charts when the host supplies no
theme, and SHALL use the host's theme when the host supplies one.

#### Scenario: draws the viewer and its charts without a surrounding theme provider
- **WHEN** the host renders the embedded viewer in a plain React tree with no theme provider
- **THEN** the viewer draws its grid and its chart

### Requirement: The viewer is available as an installable package with its styles

The product SHALL be installable as a package that provides the viewer component, its type
declarations and the styles the viewer needs, and SHALL NOT export a save operation.

#### Scenario: provides the viewer and its styles from the package
- **WHEN** the package entry and its style entry are inspected
- **THEN** the package provides the viewer component, its declarations and its stylesheet

#### Scenario: exposes no save operation from the package
- **WHEN** the package entry is imported
- **THEN** it exports no function or method that saves a workbook
