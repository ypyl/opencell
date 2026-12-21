# Design

## Where a link comes from

The sheet part ends with a `<hyperlinks>` block. Each entry names a cell and an
optional relationship:

```
<hyperlinks><hyperlink ref="B2" r:id="rId3"/></hyperlinks>
```

and the sheet's own relationships file maps `rId3` to a target with
`TargetMode="External"`. An entry with no `r:id` points at another cell, and this
change draws it as text.

The reader resolves the target once, at read time, and stores it on the cell, so the
grid never holds a URL it has not checked.

## The check

```
const SAFE = /^(https?|mailto):/i
```

Anything else is dropped: `javascript:`, `data:`, `file:`, `vbscript:`, and a relative
path that would resolve against the app's own origin. Dropping means the cell keeps
its text and becomes plain, which is the behaviour the spec asks for. A cell with no
link and a cell with a refused link look the same, which is the point: a refused target
should not advertise itself.

Leading and trailing whitespace is trimmed first, because a target that begins with a
space would otherwise fail the pattern and a target that ends with one would carry it
into the href.

## How it draws

An anchor inside the cell, `target="_blank"`, `rel="noreferrer noopener"`, coloured
and underlined. The rel matters: without `noopener` the opened tab can reach back
through `window.opener`, which is the second scenario and the reason it exists.

The anchor sits inside the cell's own text, so spilling, wrapping, alignment and
styles all apply unchanged.

## Not done

The second click, internal references, tooltips, and the legacy format's record.
