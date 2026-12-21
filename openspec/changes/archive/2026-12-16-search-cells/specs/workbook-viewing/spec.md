# Spec Delta

## ADDED Requirements

### Requirement: Search finds cells by their displayed text

The product SHALL let a user enter a search query in the viewer and SHALL find
every cell on the visible sheets whose displayed text contains the query,
ignoring case. It SHALL search the values from the file and edits made in the
viewer, SHALL match a formula cell by its displayed result rather than its
formula, and SHALL leave hidden sheets, hidden rows and hidden columns out of
the results.

#### Scenario: finds every cell whose text contains the query
- **WHEN** the user enters a query that appears inside the text of several cells
- **THEN** every one of those cells is found

#### Scenario: ignores the case of the query and the cell
- **WHEN** the user enters a query in different letter case from the cell's text
- **THEN** the cell is still found

#### Scenario: finds a cell by the number or date it displays
- **WHEN** the user enters a query that appears in the formatted text of a number or date cell
- **THEN** that cell is found

#### Scenario: finds an edited cell by its new value
- **WHEN** the user edits a cell and then searches for text in the new value
- **THEN** the edited cell is found

#### Scenario: finds a formula cell by its displayed result
- **WHEN** the user searches for text shown as a formula cell's stored result
- **THEN** the formula cell is found, and searching for the formula text does not find it

#### Scenario: leaves hidden sheets rows and columns out of the matches
- **WHEN** matching text sits on a hidden sheet or in a hidden row or column
- **THEN** those cells are not found

### Requirement: Search highlights its matches

The product SHALL highlight every match on the active sheet and SHALL mark the
current match differently from the other matches. It SHALL show the active
sheet's matches when the user switches sheets, and host-specified highlights
SHALL stay drawn alongside search highlights.

#### Scenario: highlights every match on the active sheet
- **WHEN** the query matches several cells on the active sheet
- **THEN** every matching cell is highlighted

#### Scenario: marks the current match differently from the other matches
- **WHEN** the query matches several cells and one is current
- **THEN** the current match is marked differently from the other matches

#### Scenario: shows the active sheet's matches after switching sheets
- **WHEN** matches exist on two sheets and the user switches to the second sheet
- **THEN** only the second sheet's matches are highlighted

#### Scenario: keeps host highlights while a search is active
- **WHEN** the host highlights cells and the user searches for something else
- **THEN** the host-highlighted cells stay highlighted while the search matches are also highlighted

### Requirement: Search navigates its matches

The product SHALL make the first match current as soon as a query matches,
SHALL show which match is current and how many matches exist, and SHALL step to
the next or previous match, wrapping at the ends. It SHALL select each current
match and bring it into view, switching to its sheet when the match lives on
another sheet, and SHALL report when a query matches no cell.

#### Scenario: starts at the first match and shows its position
- **WHEN** the user enters a query that matches several cells across sheets
- **THEN** the first match is current, selected and reported as the first of the total

#### Scenario: moves to the next and previous matches
- **WHEN** the user moves to the next match and then to the previous one
- **THEN** the current match moves forward and then back to where it started

#### Scenario: wraps from the last match to the first
- **WHEN** the last match is current and the user moves to the next match
- **THEN** the first match becomes current

#### Scenario: switches sheets to reveal a match on another sheet
- **WHEN** the next match lives on another sheet
- **THEN** the viewer switches to that sheet and makes the match current there

#### Scenario: scrolls the current match into view
- **WHEN** the current match is a cell outside the visible part of the sheet
- **THEN** the sheet scrolls until that cell is in view

#### Scenario: reports a query that matches no cell
- **WHEN** the user enters a query that matches no cell
- **THEN** the viewer reports that there are no matches and highlights nothing

### Requirement: Search ends cleanly

The product SHALL clear search highlights, the match count and the current
match when the user clears the query or opens another workbook, and SHALL
restore host highlights unchanged when search highlights go away.

#### Scenario: clears the search highlights when the query is cleared
- **WHEN** the user clears the query after seeing matches
- **THEN** search highlights, the current match and the count are gone

#### Scenario: clears the search when another workbook is opened
- **WHEN** a search is active and the user opens another workbook
- **THEN** the query is cleared and no matches remain

#### Scenario: restores host highlights when the search is cleared
- **WHEN** host highlights were present during a search and the user clears the query
- **THEN** only the host highlights remain
