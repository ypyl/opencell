# 0008. Publish opencell as an embeddable viewer package

- Status: Accepted
- Date: 2026-12-16

## Context

opencell currently ships as one standalone Vite application. The readers, model and sheet
renderer already sit apart from `App.tsx`, but the public surface is still the page: the app
owns the file picker, the open state, the Save a copy button and the viewer in one component.
`package.json` is private, the build has no library entry, no declarations and no package
stylesheet, and the demo entry imports every style.

The product is meant to be a component another React application installs from npm. The host
application owns choosing a file and any saving it wants to do. The viewer and the bottom bar
with sheet tabs and zoom are the reusable part. A host passes a file to the viewer and the
viewer carries the reading, cancellation, loading, error and editing behavior needed to show
it. Saving is deliberately out of scope for the package, so the package exposes no writer and
no save control.

## Decision

We will publish one unscoped npm package, `opencell`, whose public API is the
`OpencellViewer` React component and the stylesheet it needs. The component accepts a
`file: File | null` prop, reads the file itself, and renders the viewer without the top
header: opening, error and notice messages, the selected-cell name and value bar, the editable
grid with in-memory edits, and the bottom bar with sheet tabs and zoom controls. It exposes no
save function, save method or save control.

The package is built as an ES module with TypeScript declarations and one stylesheet exported
at `opencell/styles.css`. React and ReactDOM are peer dependencies. Mantine, Mantine Charts,
Recharts and TanStack Virtual stay runtime dependencies of the package. The viewer uses an
outer Mantine provider when the host renders one, and provides a default provider when the
host renders none, so the component works in a plain React host and follows a host theme when
present.

The demo application keeps its header, file picker and Save a copy behavior by sharing the
internal viewer state and body with the component. The writer stays internal to the demo and
is not exported from the package. Building the library is the default build; building the
demo remains a separate command. Publishing to npm is a human release step, not part of this
change.

## Consequences

- A host can install one package and use the viewer without copying the app shell; the host
  owns file selection and saving.
- The demo stays the regression check for the full app, including saving, while the package
  keeps a smaller public surface.
- No new runtime dependency is added; the packaging only changes which dependencies are
  external peers and which are dependencies.
- `npm run build` produces the library package instead of the demo page; the demo has its own
  build command.
- The package version stays `0.0.0` until a release sets it; publishing is a separate release
  action.

## Alternatives

- **Publish the full app shell as the component.** Includes the header, file picker and Save a
  copy controls, which the host is supposed to own; rejected by the product decision.
- **Require the host to set up Mantine and import its styles.** More setup for a host that
  does not use Mantine; the fallback provider and bundled styles keep the component usable on
  its own while letting a Mantine host share its theme.
- **Export the reader and writer as public functions.** Gives consumers lower-level tools
  that are not part of the viewer contract, and saving is out of scope for the package.
- **Bundle React and Mantine into the package.** Avoids peer setup but duplicates React and
  theme context in a host app; React stays a peer dependency and the other packages stay
  runtime dependencies.
