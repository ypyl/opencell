## ADDED Requirements

### Requirement: A line chart draws a line for each series it holds

The product SHALL draw a line chart from the values the file caches for it, one line per
series through its values in order, scaled so the largest value reaches the top of the frame
the file gives the chart.

#### Scenario: draws a line through each cached value
- **WHEN** a line chart caches three values in one series
- **THEN** one line is drawn through three points

### Requirement: A chart of a kind the product does not draw leaves its space empty

The product SHALL leave the space of a chart it does not draw empty, and SHALL draw the
rest of the sheet as if the chart were not there.

#### Scenario: leaves an area chart's space empty
- **WHEN** a sheet holds an area chart
- **THEN** nothing is drawn there and the sheet's cells are unchanged

## REMOVED Requirements

### Requirement: A chart of a kind the product does not draw changes nothing

**Reason**: its example was a line chart, which this change starts drawing; the restated
requirement above names an area chart instead.

**Migration**: the two tests that carried the old scenario title are renamed to the area
chart scenario.
