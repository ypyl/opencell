# 0006. Draw charts with Mantine Charts, not by hand

- Status: Accepted
- Date: 2026-12-15

## Context

Chart support grew by hand: bars, slices and lines drawn as plain SVG marks from the values
the file caches, because ADR 0001 kept the dependency list to React, Mantine and TanStack
Virtual. Comparing `a private modern workbook` in LibreOffice with this product after line charts shipped
showed how much of a chart that leaves out: no panel, no axes or gridlines, no tick labels,
no category labels, no legend. Adding those by hand is rebuilding a chart library one
feature at a time, and each one is a thing to maintain and test.

Mantine Charts is the chart package of the Mantine family this product already uses. It
renders bar, line and pie charts through Recharts, with axes, grid lines, labels, a legend
and a tooltip built in. Its peer dependencies are the exact `@mantine/core` and
`@mantine/hooks` already installed.

## Decision

Draw every chart kind this product draws (bar, line and pie) with `@mantine/charts` and its
peer `recharts`, fed from the values, series names and category labels our readers take from
the workbook cache.

In scope: the three chart kinds above, with the value axis, gridlines, tick labels,
category labels, legend and tooltip the library provides, on a white panel with a border
that covers the cells behind it.

Out of scope: reading remains ours, unchanged (ADR 0001's decision about parsers stands);
chart titles, data labels, area and other kinds, series colours taken from the file, and
interaction beyond the library's own tooltip.

## Consequences

- Two runtime dependencies are added, `@mantine/charts` and `recharts`, so ADR 0001's list of
  runtime dependencies is amended (status `Amended by 0006`); its decision that no library
  parses a workbook is not touched.
- The bundle grows by Recharts, and the hand-drawn mark code and its tests give way to thin
  wrappers and tests against the rendered chart.
- Charts look and behave like Mantine Charts, including its theme and tooltip, which is a
  better match for LibreOffice than the bare marks were.
- Recharts renders inside a responsive container; a chart needs a box with a real pixel size
  to draw in, which the grid already gives it, and the tests must give it one too.

## Alternatives

- **Add the chrome by hand** (the plan this change carried before): a panel, an axis, ticks,
  gridlines, turned category labels and a legend in our own SVG. No dependency, but it is
  re-implementing a chart library's job and every later request (tooltips, titles, data
  labels, more axes) would repeat the work.
- **Another chart library** (Chart.js, ECharts, Victory): a new dependency outside the
  Mantine family, duplicating a package that matches the rest of the chrome.
