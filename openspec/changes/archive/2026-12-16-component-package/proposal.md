# Publish opencell as an embeddable viewer package (L2)

ADR: [0008. Publish opencell as an embeddable viewer package](../../../adr/0008-publish-opencell-as-an-embeddable-viewer-package.md)

## Why

opencell is built as one application in this repository. Its readers, model and sheet
renderer sit apart from the page, but the public surface is still the app: the header with
Open workbook and Save a copy is coupled to the viewer, `package.json` is private, the build
produces only the demo page, and the styles are imported by the demo entry.

The product is meant to be a component another React app installs from npm. The host should
choose a file and decide whether and how to save it; the viewer and the bottom bar with sheet
tabs and zoom should be the reusable part. Passing the chosen file into the viewer lets the
viewer own reading, cancellation, loading, error and in-memory editing without exporting the
app header or a writer.

## What Changes

- The repository builds an npm package named `opencell` exposing `OpencellViewer` and the
  stylesheet it needs.
- `OpencellViewer` accepts a `File` (or no file) prop, reads the workbook itself, and shows
  the viewer without the top header: opening, error and notice messages, the selected-cell
  name and value bar, the editable grid, and the bottom bar with sheet tabs and zoom.
- The package exports no save function, save method or save control. Edits live in memory
  until the file changes.
- The demo app keeps its header, file picker and Save a copy behavior by sharing internal
  viewer state; saving stays internal to the demo and is not exported.
- The library build emits ES module JavaScript, type declarations and one stylesheet; React
  and ReactDOM are peer dependencies while the existing UI runtime packages stay dependencies.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: adds embedding with a host-supplied file, viewer ownership of opening
  and errors, absence of open/save controls in the viewer, the viewer's own appearance, and
  the installable package surface.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains the embedding requirements and scenarios
  at archive.
- `adr/0008-publish-opencell-as-an-embeddable-viewer-package.md` records the package and
  component decision.
- `src/index.ts` becomes the public entry; `src/ui/OpencellViewer.tsx`, shared viewer state
  and the reusable viewer body are added; `src/App.tsx` stays as the demo host with internal
  save.
- `package.json` gains public package metadata, exports, files, peer dependencies and a
  separate demo build script; library and declaration build configuration, styles entry,
  README and CHANGELOG change.
- No new runtime dependency, no removed behavior and no publishing action in this change.

## Routing

0. **Does observable behavior change?** Yes for a consuming React application: it can install
   the package and render the viewer by supplying a file, with tabs and zoom inside and no
   open/save controls. The demo app's visible behavior stays the same.
1. **Can it be undone easily?** Yes, in one commit: remove the library entry, build config
   and package metadata, and the repository returns to the standalone app. Nothing is
   published to npm by this change.
2. **Can a machine prove it correct?** Yes: component tests render the embedded viewer from a
   `File` prop (first sheet, tabs and zoom, error, loading, newer file replacing an older
   read, empty state, reset, edit in memory, no header/save controls, chart without a host
   theme), and package tests verify the exports, metadata and absence of a save operation.
3. **Does anything outside the change depend on it?** The public component, its declarations
   and its stylesheet form a new package contract recorded in `package.json` and the built
   declarations. That contract boundary makes this L2; publishing a version is not part of
   the change, so it stays below L3.

## Out of scope

- Actual `npm publish`, npm account setup, version bump and release tag.
- Exporting readers, the writer or the workbook model.
- Header, title, file picker or Save a copy controls in the package.
- A hosted demo, CI pipeline or visual change to the demo app.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: adr/0008-publish-opencell-as-an-embeddable-viewer-package.md sha256:943a2b6b2beb29f6189c2735408d9079447f200c1e4eca3aeef4809345071ced
- Artifact: openspec/changes/component-package/proposal.md sha256:571fe9053d96ce65dd2f8f0b4943f4fe56c26fe946e66d46ae9de7f27f34c28e
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/component-package/specs/workbook-viewing/spec.md sha256:f32a4900cf21ce7bd84c099b5b1b50bdcf451fa09d5b20ce3b6c4298dfc8e2e5
- Artifact: openspec/changes/component-package/proposal.md sha256:571fe9053d96ce65dd2f8f0b4943f4fe56c26fe946e66d46ae9de7f27f34c28e
- Words: "(none)"
