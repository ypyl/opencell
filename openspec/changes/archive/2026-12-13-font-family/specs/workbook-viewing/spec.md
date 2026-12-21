## MODIFIED Requirements

### Requirement: A cell keeps the appearance the file gives it

The product SHALL draw each cell with the appearance the file assigns: the font
family, font weight, italic, underline, strikethrough, font size, text colour,
background fill, the borders the file sets and not the ones it does not, and
horizontal and vertical alignment. When the machine does not have the named font,
the cell SHALL draw in a fallback rather than not at all.

#### Scenario: draws a bold filled cell the way the file describes it
- **WHEN** a cell carries a bold font and a solid background
- **THEN** it draws bold on that background

#### Scenario: draws only the borders the file sets
- **WHEN** a cell carries a bottom border and no other
- **THEN** it draws a bottom border and no other side

#### Scenario: keeps a cell readable when a colour cannot be resolved
- **WHEN** a cell carries a colour the product cannot resolve
- **THEN** the cell still draws, in the default colour

#### Scenario: draws a cell in the font the file names
- **WHEN** a cell names a font family
- **THEN** the cell asks for that family, with a fallback beside it
