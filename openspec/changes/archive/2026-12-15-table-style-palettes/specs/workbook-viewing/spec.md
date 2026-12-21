## ADDED Requirements

### Requirement: A built-in table style draws its colours from the theme

The product SHALL draw a table that names a built-in table style with that
style's header fill, header text colour and weight, and its row bands, taken
from the workbook's theme colours. Where a built-in style alternates two band
tones, the product SHALL draw both. A header fill, colour or weight the table
states itself SHALL win over the style's.

#### Scenario: draws a built-in table style's header and bands
- **WHEN** a table names the built-in Medium 3 style and its cells carry no fill
- **THEN** the header draws in the style's accent fill with white bold text and alternate data rows draw the style's light band and no fill

#### Scenario: takes a built-in table style's colours from the workbook theme
- **WHEN** the workbook theme changes the accent colour the built-in style uses
- **THEN** the header and band draws follow the changed theme accent

#### Scenario: draws two lighter tones where a built-in style alternates its bands
- **WHEN** a table names the built-in Medium 9 style
- **THEN** the data rows alternate the style's two lighter band tones

#### Scenario: keeps a header fill the table states itself
- **WHEN** a table names a built-in style and also states a header fill of its own
- **THEN** the header uses that stated fill and the row bands still follow the style
