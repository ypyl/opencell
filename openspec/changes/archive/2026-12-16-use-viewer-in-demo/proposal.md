# Use the published viewer in the demo app (L0)

## Why

`App.tsx` renders the internal `ViewerBody` directly, so the running demo never exercises
the public `OpencellViewer` component that package consumers import. The demo could drift
from the packaged component while all tests stay green.

## What Changes

- The demo App renders `OpencellViewer` for the viewer and provides its existing viewer state
  through an internal, non-exported context so the header's Save a copy can still read the
  original bytes, sheet and edits.
- `OpencellViewer` uses that provided state when it is present and keeps owning its own
  state when used standalone.
- Public package imports, props and exports stay unchanged. No user-visible behavior moves.

## Capabilities

No requirement moves; `skip_specs` is set. The existing workbook viewing, editing and saving
behavior stays intact.

## Impact

- `src/App.tsx`, `src/ui/OpencellViewer.tsx`, `src/ui/viewer-state.ts` and existing tests.
- No public contract, dependency or generated package entry changes.

## Routing

0. **Does observable behavior change?** No. Opening, viewing, editing, tabs, zoom, notices
   and Save a copy behave as they did; the demo just renders the public component.
1. **Can it be undone easily?** Yes, in one commit restoring the direct `ViewerBody` render.
2. **Can a machine prove it correct?** Yes: existing App tests cover opening, viewing,
   editing and the Save a copy download through `OpencellViewer` once App renders it, and the
   component tests cover standalone use.
3. **Does anything outside the change depend on it?** No. The npm package entry, props and
   stylesheet are unchanged, so no contract moves.
