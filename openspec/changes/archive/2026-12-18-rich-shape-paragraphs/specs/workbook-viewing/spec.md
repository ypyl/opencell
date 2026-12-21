## ADDED Requirements

### Requirement: A shape's paragraphs keep their own alignment and run style

The product SHALL draw each paragraph of a shape's text with the alignment and font
colour the paragraph and its runs state, and SHALL draw multiple paragraphs on
separate lines inside the shape.

#### Scenario: draws a shape's paragraphs with their own alignment and colour
- **WHEN** a shape carries three paragraphs with left, centre and right alignment and red, green and blue runs
- **THEN** each paragraph draws on its own line at its alignment and colour inside the shape
