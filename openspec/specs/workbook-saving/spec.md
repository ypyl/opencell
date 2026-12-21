# workbook-saving Specification

## Purpose

TBD - created by archiving change save-a-copy. Update Purpose after archive.

## Requirements

### Requirement: An edited workbook can be saved as a new file

The product SHALL let a user save a workbook they have edited, as a new file, with every
changed cell holding its new value when the file is opened again.

#### Scenario: saves a workbook with an edited cell
- **WHEN** the user edits a cell and saves
- **THEN** the saved workbook holds the new value in that cell and can be read again

### Requirement: Saving preserves every part the product does not model

The product SHALL copy every entry of the workbook it did not change byte for byte, so a
chart, a picture, a macro or any other part it never read survives the save.

#### Scenario: leaves an untouched part byte for byte
- **WHEN** a workbook with parts the product does not model is saved
- **THEN** those parts are identical to the ones in the original file

### Requirement: The original file is never written to

The product SHALL write only to a new file, and SHALL NOT ask for or take write access
to the file the user opened.

#### Scenario: writes only the file the user chooses
- **WHEN** a workbook is saved
- **THEN** the product produces one new file and never touches the one it read

### Requirement: A save that cannot apply an edit says so

The product SHALL leave a cell it cannot rewrite safely at its old value, and SHALL tell
the user which cells were not written rather than reporting a complete save.

#### Scenario: reports a cell it could not rewrite
- **WHEN** an edit cannot be written into the sheet part
- **THEN** the cell keeps its old value and the save names it
