## ADDED Requirements

### Requirement: A host can highlight sheet-qualified cell ranges

The viewer SHALL accept an optional list of sheet-qualified A1 cell or range references from
its host. The viewer SHALL visibly highlight every cell in each valid range on that range's
sheet, SHALL show each highlight only on the sheet it names, SHALL leave cell values, styles
and editability unchanged, and SHALL clear the highlights when the list is missing or empty.

#### Scenario: highlights the cells of a sheet-qualified range
- **WHEN** the host supplies `Sheet1!A1:A2` and the cell holds a value
- **THEN** both cells of that range draw with the highlight

#### Scenario: highlights ranges on different sheets on their own sheets
- **WHEN** the host supplies ranges naming two different visible sheets
- **THEN** each sheet draws only the cells highlighted for that sheet

#### Scenario: accepts a quoted sheet name with a space
- **WHEN** the host supplies `'My Sheet'!B3:B6` for a sheet named `My Sheet`
- **THEN** the cells in that range draw with the highlight

#### Scenario: clears the highlights when the range list is empty
- **WHEN** the host replaces a highlighted list with an empty list
- **THEN** no cell remains highlighted

#### Scenario: keeps a highlighted cell editable
- **WHEN** the user edits a highlighted cell
- **THEN** the cell accepts the edit and keeps its highlight

### Requirement: Invalid highlight references are ignored

The viewer SHALL ignore a reference with no sheet qualifier, a malformed cell reference, or
a sheet the workbook does not show, and SHALL clip a valid range to the sheet's used bounds.

#### Scenario: ignores a range that names no sheet
- **WHEN** the host supplies `A1:A2` without a sheet qualifier
- **THEN** no cell is highlighted and the grid keeps working

#### Scenario: ignores a range that names a sheet the workbook does not show
- **WHEN** the host supplies a range for a missing or hidden sheet
- **THEN** no cell is highlighted

### Requirement: The viewer focuses the first highlighted range

When the host supplies a range list, or a workbook finishes loading while a list is supplied,
the viewer SHALL focus the first valid range in the list: it SHALL switch to that range's
sheet, SHALL make the range's top-left cell the selected cell, and SHALL scroll the first
range into view. Supplying the same range list contents again SHALL NOT move the focus again,
and clearing the list SHALL NOT move the selection.

#### Scenario: switches to the first range's sheet and selects its top-left cell
- **WHEN** the host supplies `Second!B3:B6` while the first sheet is showing
- **THEN** the viewer selects the `Second` tab and names `B3` as the selected cell

#### Scenario: scrolls the first highlighted range into view
- **WHEN** the host supplies a range far below and to the right of the visible area
- **THEN** the grid scrolls so the range's top-left cell is in view

#### Scenario: focuses the first range again only when the range list changes
- **WHEN** the same range list contents are supplied again after the user selects another cell
- **THEN** the selection stays on the cell the user chose

#### Scenario: does not move the selection when the range list is cleared
- **WHEN** the host clears a range list after the user selected another cell
- **THEN** the selected cell stays where it was and the highlights disappear

### Requirement: Highlights belong to their sheets when tabs switch

The viewer SHALL show a sheet's highlights only while that sheet is displayed, and switching
tabs SHALL NOT move the selected cell by itself.

#### Scenario: shows highlights only on their own sheet when the user switches tabs
- **WHEN** the host highlights `First!A1` and the user switches to the `Second` tab
- **THEN** the `Second` sheet draws no highlight and the selection is unchanged by the switch; switching back shows the highlight again
