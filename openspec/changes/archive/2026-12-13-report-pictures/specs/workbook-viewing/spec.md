## MODIFIED Requirements

### Requirement: A picture that cannot be drawn does not damage the sheet

The product SHALL skip a picture whose format it cannot draw, SHALL draw the rest of the
sheet as if that picture were not there, and SHALL tell the user how many pictures it
skipped on a sheet so that an empty area has an explanation.

#### Scenario: skips a picture in a format the browser cannot draw
- **WHEN** a workbook carries a picture in a format the browser cannot render
- **THEN** the sheet opens with its cells and its other pictures intact

#### Scenario: says how many pictures it could not draw
- **WHEN** a sheet carries a picture the browser cannot render
- **THEN** the interface names the count rather than leaving the area unexplained
