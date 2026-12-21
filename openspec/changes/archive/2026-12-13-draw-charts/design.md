# Design

## Two parts, one anchor

A chart is a picture with different contents. The sheet points at a drawing, the
drawing holds a `graphicFrame` with a `c:chart` relationship, and that relationship
resolves to a chart part instead of a media file. The anchor arithmetic is the same as
a picture's, so the drawing reader gains a second kind of object and nothing else
changes.

```
Sheet.charts: { x, y, width, height, kind: 'bar' | 'pie', series: number[][] }[]
```

## The values are already in the file

Every series in a chart part carries a cache:

```
<c:ser><c:cat><c:strRef><c:strCache><c:pt><c:v>Jan</c:v>...
        <c:val><c:numRef><c:numCache><c:pt><c:v>12</c:v>...
```

Reading the cache is what avoids a formula evaluator and a cell-reference resolver. A
series with no cache is skipped, because resolving `Sheet1!$B$2:$B$5` would mean
reimplementing the part of Excel this product deliberately does not have.

## Drawing

Plain SVG, no library:

- **Bar**: one rectangle per value, width divided by the count, height by value over
  the largest. A negative value draws below the baseline; the baseline sits at the
  bottom when nothing is negative, which is the common case.
- **Pie**: one path per value, each an arc from the running angle to the next, sized by
  the value over the total.

Colours come from a fixed palette rather than the file's own theme, because the chart's
theme index resolves against a chart theme part that is its own small problem. A fixed
palette is honest: it says "this is a chart", not "this is the exact chart".

## Not done

Axes, legends, titles, gridlines, data labels, and every chart type but bar and pie.
