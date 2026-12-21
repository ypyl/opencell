## ADDED Requirements

### Requirement: A chart draws the title text the file stores

The product SHALL draw a chart title above the chart's plotted data when the chart
part stores title text.

#### Scenario: draws the title text the file stores
- **WHEN** a chart part stores the title text "Quarterly Sales"
- **THEN** "Quarterly Sales" is drawn as the chart's title above the plot

### Requirement: A chart with an empty title draws the fallback title

The product SHALL draw the title `Chart Title` when a chart declares a title element
that carries no title text.

#### Scenario: draws the fallback title when the title element is empty
- **WHEN** a chart declares a title element with formatting but no title text
- **THEN** `Chart Title` is drawn as the chart's title above the plot

### Requirement: A chart without a title draws none

The product SHALL draw no title when the chart deletes its title or carries no title
element.

#### Scenario: draws no title when the chart deletes its title
- **WHEN** a chart marks its title as deleted
- **THEN** no title is drawn for that chart

#### Scenario: draws no title when the chart has no title element
- **WHEN** a chart part carries no title element
- **THEN** no title is drawn for that chart
