## ADDED Requirements

### Requirement: A sheet draws at the zoom its file saves

The product SHALL draw a sheet at the zoom its view saves, so that cells, text, pictures,
charts and shapes are as large as the file asks, and SHALL draw a sheet that saves no zoom
at its natural size.

#### Scenario: draws a sheet at the zoom its file saves
- **WHEN** a sheet's view saves a zoom above 100%
- **THEN** its cells and text draw that much larger

#### Scenario: draws a sheet that saves no zoom at full size
- **WHEN** a sheet's view saves no zoom
- **THEN** it draws at its natural size
