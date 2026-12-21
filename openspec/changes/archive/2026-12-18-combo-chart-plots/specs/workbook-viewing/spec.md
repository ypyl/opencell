## ADDED Requirements

### Requirement: A chart that combines plot kinds draws each kind

The product SHALL draw every plot kind a chart combines, so a bar-and-line chart
draws its bars and its lines in the same chart frame.

#### Scenario: draws bars and lines in a combined chart
- **WHEN** a chart combines a bar plot with a line plot
- **THEN** its frame draws a bar for each bar value and a line through each line value
