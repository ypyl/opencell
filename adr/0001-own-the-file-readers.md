# 0001. Own the file readers, take no parsing dependency

- Status: Amended by 0006
- Date: 2026-12-13

## Context

The product needs an embeddable spreadsheet for React apps: open a real workbook,
show what Excel shows, let a user edit a cell. Every existing option fails on one
of two axes, price or control.

Paid: Syncfusion charges $1,199 per developer per year and needs a .NET or Java
service to convert a workbook. SpreadJS is $999 per developer plus a deployment
licence from $12,499 per year per domain.

Free but hollow: Univer's core is Apache-2.0, but reading and writing a workbook
is the paid Server SDK, so the free tier is a grid that cannot open the file the
product exists for. Luckysheet is archived. fortune-sheet gets 72 npm downloads a
week.

Free but not ours: ExcelJS is MIT, last pushed January 2025, slow on styled files,
and its write path loses what it did not model. SheetJS CE is Apache-2.0 but is
installable only from its own CDN, and style fidelity is limited. A dependency we
cannot fix is a liability when the code that uses it is written and maintained by
an agent that could have written the dependency.

The product must also open the legacy format. `.xls` is not a variant of `.xlsx`:
it is an OLE2 compound file (CFBF) holding a stream of binary BIFF8 records, while
`.xlsx` is a zip of XML. Two containers, two parsers, and no maintained
permissive-licence reader for the legacy one except SheetJS.

Meanwhile the browser ships both primitives the modern reader needs:
`DecompressionStream('deflate-raw')` for a zip entry body, and `DOMParser` for the
XML inside it. The legacy reader needs nothing from the platform beyond
`DataView`.

## Decision

We will read every spreadsheet format in this repository, one reader per
container, behind one model. The first reader handles `.xlsx` (zip and XML), the
second handles `.xls` (CFBF and BIFF8). No library parses a workbook. The only
runtime dependencies are React, Mantine and TanStack Virtual, none of which touch
a file.

Both readers resolve what they read into one neutral model: a cell carries its
display string and its already-resolved appearance, never a reference into a
format-specific table. The grid is written once.

## Consequences

Two parsers, not one. The legacy reader is the same order of work as the modern
one: a compound-file filesystem first, then a binary record parser with shared
strings that split across records, packed numbers, and cached formula results.

Style resolution is duplicated per format, because `.xlsx` carries theme colours
with tint while `.xls` carries an indexed palette. Keeping the model resolved and
format-neutral is what stops the second reader from becoming a refactor of the
first, so that rule is not optional.

Untrusted input grows a surface: a compound file has a sector chain, and a chain
can loop. Bounds and cycle detection are part of the reader, not a later pass.

A file we render wrongly is a bug we can fix in an afternoon, and the fix ships
the same day. There is no vendor ticket and no upgrade we cannot make.

Bundle size and supply chain stay small: three UI packages, no transitive parser.

Writing a workbook is out of scope, for every format. Reading is safe to get wrong
and fix; writing is not, because a wrong write destroys formatting silently.

## Alternatives

- **Syncfusion Spreadsheet with the Community Licence**: free under $1M revenue,
  but opening and saving runs on their server-side Excel library, so the product
  would need a server.
- **SpreadJS**: the only full-fidelity client among the commercial options,
  rejected on price.
- **Univer OSS**: the closest architecture to what this product wants, rejected
  because import and export is the paid part.
- **ExcelJS**: MIT, rejected for staleness, speed, and lossy writes. It never read
  `.xls` anyway.
- **SheetJS CE for the legacy format only**: it is the one place a library would
  be justified, because it is the only maintained BIFF reader in JavaScript.
  Rejected for the same install path and fidelity reasons as above. This is the
  fallback if the legacy reader costs more than it is worth, and using it is a new
  ADR rather than a quiet change.
- **Support `.xlsx` only and tell users to convert**: rejected, because the files
  are the reason the product exists.
- **IronCalc**: a better engine than this product will ever have, but no charts,
  and the UI is an application rather than a component.
