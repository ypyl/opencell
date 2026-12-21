## ADDED Requirements

### Requirement: A bar chart draws a bar for each value it holds

The product SHALL draw a bar chart from the values the file caches for it, one bar per
value, scaled so the largest value is the tallest bar, inside the frame the file gives
the chart.

#### Scenario: draws a bar for each cached value
- **WHEN** a bar chart caches three values
- **THEN** three bars are drawn, the tallest being the largest value

### Requirement: A pie chart draws a slice for each value it holds

The product SHALL draw a pie chart from the values the file caches for it, one slice
per value, each sized by its share of their total.

#### Scenario: draws a slice for each cached value
- **WHEN** a pie chart caches three values
- **THEN** three slices are drawn

### Requirement: A chart of a kind the product does not draw changes nothing

The product SHALL leave the space of a chart it does not draw empty, and SHALL draw the
rest of the sheet as if the chart were not there.

#### Scenario: leaves a line chart's space empty
- **WHEN** a sheet holds a line chart
- **THEN** nothing is drawn there and the sheet's cells are unchanged
