# Bound compound-file reads (L0)

## Why

The legacy `.xls` reader trusts the stream sizes, sector counts, and DIFAT chain
in the compound-file header. A small file can declare a multi-gigabyte root or
stream size and trigger a huge allocation, or point the DIFAT at the same sector
repeatedly and amplify a tiny file into a massive allocation table. This is a
denial-of-service defect against the existing requirement that a file beyond a
limit is refused, never shown.

This is the first child of the `security-limits` goal. The expected remaining
children are column bounds, anchor bounds, row-default painting, chart ranges,
merge area, zip inflation totals, XML entity guards, filter ranges, chart
series limits, and action pinning.

## What Changes

- Reject compound files whose declared root or stream sizes exceed the
  uncompressed-size limit before allocating memory.
- Bound allocation-table and DIFAT counts by the sectors the file actually
  holds, and reject DIFAT chains that repeat a sector or repeat FAT sectors.
- Validate the sector shift fields before computing sector sizes.
- Add regression tests for oversized stream declarations, oversized root
  declarations, and a looping DIFAT sector.

## Routing

0. **Does observable behavior change?** No requirement moves. The durable
   requirement "A file beyond the limits is refused, never shown in part"
   already says such a file is refused; the change stops a malformed file from
   hanging or exhausting memory before the refusal.
1. **Can it be undone easily?** Yes, one commit restores the previous reader.
2. **Can a machine prove it correct?** Yes, crafted compound files in
   `src/cfb/read.test.ts` assert each refusal, and `bash scripts/verify.sh`
   runs lint, build and tests.
3. **Does anything outside the change depend on it?** No. The public workbook
   API, file formats, and limits messages stay the same; no contract document
   changes.
