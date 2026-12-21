## ADDED Requirements

### Requirement: A chart draws its panel, axes, labels and legend

The product SHALL draw a chart on a white panel of its own frame that covers the cells behind
it, SHALL draw the value axis with horizontal gridlines and a tick label for each, SHALL draw
the category labels the file caches under the plot, and SHALL draw a legend with a colour
sample and the name of each series the file names.

#### Scenario: draws a chart on a panel covering the cells behind it
- **WHEN** a sheet carries a chart of a drawn kind
- **THEN** the chart's frame is filled by a bordered panel above the cells

#### Scenario: draws the value axis with gridlines and tick labels
- **WHEN** a line or bar chart caches values
- **THEN** horizontal gridlines with a tick label at each are drawn, scaled to those values

#### Scenario: draws the category labels under the plot
- **WHEN** a chart's cache carries category labels
- **THEN** one label is drawn under the plot for each category

#### Scenario: draws a legend naming each series
- **WHEN** a chart's series carry names
- **THEN** a legend item with a colour sample and that name is drawn for each series
