# Design

## Read

A chart part already gives this product the cached values of each series and its anchor. It
also carries, per series, `<c:tx>` (the series name) and once per chart `<c:cat>` (the
category labels), both usually as `strCache` entries beside the values, and occasionally as
a numeric cache. The reader will take:

- `names: string[]`, one per series, from each series' `<c:tx>`, empty when absent;
- `categories: string[]`, from the first series' `<c:cat>`, empty when absent;
- values only from `<c:val>`'s cache, so a numeric category cache is no longer counted as
  values.

## Model

`SheetChart` gains `categories: string[]` and `names: string[]`, alongside the kind and the
series it already had. The place step is unchanged.

## Render

Each chart stays an absolutely positioned box at the anchored position and size, and becomes
a white panel with a thin border that covers the cells behind it. Inside it:

- a **line chart** is Mantine's `LineChart`, one series per cached series, `withDots={false}`
  and a linear curve, `gridAxis="x"` so the gridlines are the horizontal ones;
- a **bar chart** is Mantine's `BarChart`, one bar per category and series;
- a **pie chart** is Mantine's `PieChart`, one slice per value;
- all three get `withXAxis`, `withYAxis`, category labels from the cache and `withLegend`
  when names exist, a tooltip on hover, and the product's palette;
- the text colour is set explicitly, because Mantine's chart text defaults to a dimmed grey
  meant for the chrome and the panel is white paper;
- the line and bar legend sits on the right of the plot with a capped width and wrapped
  names, as LibreOffice draws it, so long names do not squeeze the plot height; the pie's
  slice legend stays at the bottom with a capped height and a smaller font.

Data is mapped once in a small pure helper per kind: a list of records keyed by a
category key, from which the same chart component reads each series by name.

## Tests

Recharts draws inside a responsive container that measures its parent, and jsdom reports
every element as zero by zero. The shared test setup resolves a chart panel's pixel frame
through the `100%` containers Recharts asks, exposing the result as `clientWidth` and
`clientHeight`, so a chart renders in a test at the size the model gives it.

## Kept

The hand-drawn mark code goes. No file reading changes beyond the names and categories, and
a numeric category cache stops being counted twice.
