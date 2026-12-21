# Design

## A rule is data, not a closure

```
ConditionalRule {
  ranges: { r1, c1, r2, c2 }[]
  style: { fill?, color?, bold?, italic? }        // resolved from dxf
  test:
    | { kind: 'compare', operator, value }
    | { kind: 'text', mode: 'contains' | 'beginsWith' | 'endsWith', text }
    | { kind: 'scale', min, max, stops: { at, color }[] }
}
```

The test is a description the grid evaluates, not a function the reader closes over.
That keeps the model inspectable in a test, keeps the reader free of the grid, and
means an unsupported rule simply never becomes a rule.

## Evaluated while drawing, not while reading

A rule can cover a hundred thousand rows. Evaluating it at read time would walk every
cell in the range; evaluating it as the grid draws walks the cells on screen, which is
about forty rows times the rules that touch them. The reader's job is to resolve the
rule and, for a colour scale, the two ends of its range, because that needs one pass
over the range and only the reader has the values.

## The colour of a scale

A scale has two or three stops. The two-stop case is a straight interpolation between
the low and high colours. The three-stop case interpolates through the middle stop,
which is what makes a red-white-green scale pass through white rather than through
brown.

The ends come from the smallest and largest numeric value in the rule's range, read
once. A range with no numbers, or with no spread, produces no shade at all rather than
a divide by zero.

## Drawing

`cellStyle` gains one parameter: the properties a matching rule adds. They are applied
after the cell's own style, so a rule's red beats the file's black, which is the whole
point of a rule. A cell no rule matches passes nothing and draws exactly as before.

## Not done

Data bars, icon sets, formula rules, the aggregate rules, borders and number formats
from a `dxf`, and `stopIfTrue`.
