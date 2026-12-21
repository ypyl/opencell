## ADDED Requirements

### Requirement: A shape the workbook draws is drawn where the file puts it

The product SHALL draw the shape a sheet anchors to cells, at the position and size those
rows and columns give it, with the fill, line, arrowheads, text and rotation the file
sets, above the cells and pictures it covers, and in the order the file stacks the shapes.

#### Scenario: draws a filled shape over the cells it covers
- **WHEN** a sheet carries a shape with a solid fill anchored over a block of cells
- **THEN** the block draws with that fill

#### Scenario: draws a shape at the size of the rows and columns it spans
- **WHEN** a shape is anchored from one cell to another
- **THEN** it is drawn at the width and height those columns and rows give it

#### Scenario: moves a shape with the cells it is anchored to
- **WHEN** the reader scrolls a sheet that carries an anchored shape
- **THEN** the shape moves with the rows and columns it is anchored to

#### Scenario: draws the text a shape carries
- **WHEN** a shape carries text of its own
- **THEN** that text is drawn inside the shape

#### Scenario: draws a shape above the cells it covers
- **WHEN** a shape and a cell occupy the same area
- **THEN** the shape is drawn over the cell

#### Scenario: draws a line with an arrowhead at the end the file names
- **WHEN** a connector carries an arrowhead at its end
- **THEN** the arrowhead is drawn at that end of the line

### Requirement: A shape the product cannot draw does not damage the sheet

The product SHALL skip a shape whose geometry or effect it does not draw, SHALL draw the
rest of the sheet as if that shape were not there, and SHALL tell the user how many shapes
it skipped on a sheet.

#### Scenario: skips a shape it cannot draw and draws the rest
- **WHEN** a sheet carries a shape the product does not draw
- **THEN** the sheet opens with its cells, its other shapes and its pictures intact

#### Scenario: says how many shapes it could not draw
- **WHEN** a sheet carries a shape the product does not draw
- **THEN** the interface names the count rather than leaving the area unexplained
