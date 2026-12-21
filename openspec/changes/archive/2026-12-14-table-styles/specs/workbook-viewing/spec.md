## ADDED Requirements

### Requirement: A table draws its header and its bands

The product SHALL draw the header of a table an Excel table defines, with the fill, the font
weight, the font colour and the rule the file names for it, and SHALL draw the alternating
row bands a table that asks for them describes.

#### Scenario: draws a table header from the colours the file names
- **WHEN** a table names a header row style
- **THEN** the header row draws with that fill and that font

#### Scenario: draws the bands a table asks for
- **WHEN** a table asks for row stripes
- **THEN** every other data row draws with a band colour and the rest with none

## MODIFIED Requirements

### Requirement: A cell keeps the appearance the file gives it

The product SHALL draw each cell with the appearance the file assigns: the font
family, font weight, italic, underline, strikethrough, font size, text colour,
background fill, the borders the file sets and not the ones it does not,
horizontal and vertical alignment, and the angle of its text, and SHALL apply the
table's own formatting where a cell carries none of its own. When the machine does
not have the named font, the cell SHALL draw in a fallback rather than not at all.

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
