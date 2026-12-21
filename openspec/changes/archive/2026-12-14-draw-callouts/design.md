# Design

## Read

`prstGeom prst="callout2"` carries six adjustments, each a value in hundred-thousandths
of the box's width or height, and may be negative:

```
adj1, adj2   the first point of the wedge base
adj3, adj4   the second point of the wedge base
adj5, adj6   the tip
```

The corpus writes `adj1 70588 adj2 -7769 adj3 70588 adj4 -32037 adj5 405884 adj6 -51458`,
so the base straddles the bottom edge and the tip sits four box widths to the right, which
is what a pointer from a label to a month on a timeline looks like.

The reader resolves all three points against the box and stores them in pixels, so the
renderer needs no adjustments:

```ts
pointer: { ax: number; ay: number; bx: number; by: number; tipX: number; tipY: number } | null
```

A shape without a pointer carries null, which is every other kind.

## Draw

Two elements per callout, in this order:

1. a filled polygon from the two base points to the tip, with the shape's own fill and
   stroke;
2. the box, drawn over it.

The polygon's base edge disappears under the box, so the result is a speech bubble with its
tail, without a single path boolean. Every point is already in the box's coordinates, so
nothing is transformed twice, and the rotation that applies to the box applies to the pair.

## The two adjustments left over

Excel uses `adj1` and `adj3` to curve the two sides of the wedge. Drawing them straight is
a `shortcut:` marker: the difference is not legible on a box twenty pixels tall, and the
upgrade is a path with the curve when a sheet asks for a large callout.

## Not a general engine

`GEOMETRY` gains one entry, `callout2`. Every other preset stays out, so the ADR's ceiling
survives this change rather than dissolving into a renderer.
