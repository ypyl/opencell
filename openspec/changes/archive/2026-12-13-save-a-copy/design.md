# Design

The decision is [ADR 0002](../../../adr/0002-write-a-copy-never-the-original.md). This
file is how it is built.

## Shape

| Module | Job |
|---|---|
| `src/zip/write.ts` | write entries back into a zip: local headers, central directory, `CompressionStream('deflate-raw')` |
| `src/xlsx/write.ts` | rewrite cell values inside one sheet part, and say which cells it could not write |
| `src/save.ts` | open the original, replace the entries that changed, produce a `Blob` |

## Writing the zip

Every entry keeps its name and its bytes. A changed entry is deflated again with
`CompressionStream`, an unchanged one could be copied as it stands, but a zip's entries
are stored deflated and the simplest correct thing is to deflate every entry we write
and record a fresh CRC32. Sizes and offsets in the central directory are recomputed from
what was written, never copied from the original, because a stale offset is a corrupt
file.

The alternative, copying compressed bytes and their local headers, would preserve more
and risk more: a changed entry's header has to be rewritten anyway, so the writer would
need both paths. One path, proven by reading the result back, is the smaller risk.

## Rewriting a sheet part

The reader learned to trust nothing, and the writer inherits that. The sheet part is
text, so the safe way to edit it is to parse it, change the one cell element, and
serialise it again. A DOM round trip through `XMLSerializer` re-encodes namespaces and
attribute quoting, which is fine for a part we are rewriting anyway.

For a cell that exists:

- a text edit becomes an inline string, so no shared-string table has to be maintained
- a number edit becomes a `<v>` with no `t` attribute
- a formula is refused, because the reader already refuses to edit one

A cell that does not exist in the part is left alone and reported, because adding one
means inserting an element in the right row with the right order, which is a change of
its own.

## What the application does

`save()` builds the blob, then hands it to the browser as a download named
`<original>-edited.xlsx`. There is no File System Access call, so the product cannot
write to a path even if it wanted to. That is a property worth keeping.

## How it is proven

- A round trip: build a workbook, edit a cell in the model, save it, read the result
  with the reader, assert the value and assert that an untouched part is identical.
- A rehearsal against a copy of the corpus, read back with the reader and, where the
  machine has one, with a second tool, recording what changed.
- A cell the writer cannot write is reported, not silently skipped.
