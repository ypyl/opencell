## ADDED Requirements

### Requirement: Search opens from a floating action bar

The product SHALL keep search controls out of the cell and sheet bars until a search button
beside the zoom controls toggles a floating search bar. The bar SHALL contain a query field,
a magnifier button that runs the query from its first match, previous and next match buttons,
the match count and a close control.

#### Scenario: hides the search controls until the search button opens them
- **WHEN** a workbook is open and the user has not pressed the search button
- **THEN** no search query field, match count or match arrows are shown

#### Scenario: opens the search bar from the button beside the zoom controls
- **WHEN** the user presses the search button beside the zoom controls
- **THEN** a floating search bar opens with the query field, magnifier button, previous and next match buttons and close control

#### Scenario: runs the query from the magnifier button
- **WHEN** a query has matches and the user has moved to a later match, then presses the magnifier button
- **THEN** the first match becomes current and the count reports the first match

### Requirement: Closing the search bar clears the search

The product SHALL clear the query, current match, count and highlights when the search bar
is closed by its toggle button, close control or Escape, and SHALL close and clear it when
another workbook opens.

#### Scenario: closes the search bar and clears its search
- **WHEN** a search is active and the user closes the search bar with the search button, close control or Escape
- **THEN** the bar disappears and the query, current match, count and highlights are gone

#### Scenario: closes and clears the search bar when another workbook opens
- **WHEN** the search bar is open with a query and the user opens another workbook
- **THEN** the search bar closes and the query, count and highlights are gone
