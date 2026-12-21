# A picture that cannot be drawn says so (L1)

## Why

`a private sample workbook` puts a picture on its first sheet in a format no browser can decode, an
EMF. The product skips it, which is what the spec requires, but it skips it silently: the
area is simply empty and a reader cannot tell a missing picture from a broken viewer. Two
people have now asked why the picture is not there.

## What Changes

- When a sheet carries a picture the browser cannot draw, the interface says how many and
  why, instead of leaving an unexplained gap.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the requirement that a picture which cannot be drawn does not damage
  the sheet now also says the product reports it.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one scenario at archive.
- The application reads the count of undrawable pictures the model already carries. No
  reader change.
- `CHANGELOG.md` gains an entry.

## Routing

0. **Does observable behavior change?** Yes, a message appears where there was silence.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a sheet with one undrawable picture shows the
   message, and a sheet without one does not.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Decoding EMF, which no browser does and which would mean a converter dependency,
  contradicting ADR 0001.
- Reading pictures anchored in the legacy VML form, which is a separate mechanism and
  would still leave this particular file blank. Recorded in `REPO-FACTS.md` as a known
  limitation with the evidence.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/report-pictures/specs/workbook-viewing/spec.md sha256:298f5ba99a097421d31ef422c339589571f001f5ae585d0c51255c7bb8df0153
- Artifact: openspec/changes/report-pictures/proposal.md sha256:f4021ee988ab9559b61769cd0fb304c515018cc5619b315c376c5e7391bd2dbb
- Words: "(none)"