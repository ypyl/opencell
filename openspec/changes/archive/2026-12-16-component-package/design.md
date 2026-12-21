# Design

## Public surface

`src/index.ts` is the library entry. It exports `OpencellViewer` and the
`OpencellViewerProps` type. `OpencellViewerProps` has one required prop:

- `file: File | null` — the file the host chose, or `null` for the empty state.

The package exports nothing else: no reader, no writer, no workbook model and no save
function. The demo continues to use internal modules directly.

`OpencellViewer` renders a full-size root (`width` and `height` 100%, flex column, `min-height`
0) so the host sizes it by sizing its container. It renders the viewer without the app
header: alerts for opening errors, save-skipped messages are demo-only and not part of its
state, the formula/edit notice, the selected-cell name and `ValueBar`, the `Grid`, and the
bottom bar with sheet tabs and zoom controls. It does not render a file input, Open button or
Save button.

## Shared viewer state

Extract the state currently in `App.tsx` into an internal hook, `useViewerState(file)`, in
`src/ui/viewer-state.ts`. It owns:

- `workbook`, `original` bytes, active sheet index, edits, selected cell, zoom override,
  opening file name, error and notice;
- deriving visible sheets, current sheet, effective zoom and per-sheet edits map;
- `useEffect` on `file`: abort any previous read, ignore stale results with a sequence guard,
  reset workbook/edits/selection/active/zoom/error/notice when the file changes or becomes
  `null`, read `file.arrayBuffer()`, call `readWorkbook(bytes, { signal })`, and store the
  original bytes for the demo save path;
- handlers for selection, editing, zoom stepping, active sheet, and notice dismissal.

An internal `ViewerBody` component renders the alerts, value bar, grid and bottom bar from
that state. `OpencellViewer` calls the hook and renders `ViewerBody`. `App.tsx` keeps its
header, file picker and internal `saveWorkbook` call, calls the same hook, and renders
`ViewerBody` with the demo-only skipped-cells alert. This keeps the saving behavior in the
demo without exporting a writer or duplicating the open/read logic.

`file` identity drives the effect. Passing the same `File` object again does not re-read;
passing another File cancels the old read and resets edits, active sheet and zoom. The
`AbortError` path stays silent; other errors show the existing message. Unmount aborts the
read.

## Styling and theme

The viewer uses Mantine components for alerts, tabs and charts, so it needs both the Mantine
CSS and a Mantine theme provider.

- `src/styles.css` imports `@mantine/core/styles.css` and `@mantine/charts/styles.css`.
  The library build takes `src/index.ts` and `src/styles.css` as its two entries, so the
  stylesheet is emitted as `dist/styles.css` (`opencell/styles.css`) without a CSS import in
  the JavaScript entry or its declarations.
- `OpencellViewer` checks for an outer Mantine provider. If the host has one, the component
  uses it and does not nest a provider. If the host has none, the component wraps the viewer
  in `MantineProvider defaultColorScheme="auto"`. The demo already has an outer provider, so
  it takes the first path.
- The demo entry keeps importing `@mantine/core/styles.css`, `@mantine/charts/styles.css`
  and `index.css`; the component itself does not depend on the demo global styles.

## Package and build

- `package.json` becomes publishable: name `opencell`, `private` removed, `license` MIT,
  `files: ["dist"]`, `sideEffects: ["*.css"]`, `main`/`module`/`types` plus an `exports` map
  with `.` (types + import) and `./styles.css`. Version stays `0.0.0` until release.
- React and ReactDOM move to `peerDependencies` (matching the installed Mantine peer range).
  `@mantine/core`, `@mantine/charts`, `@mantine/hooks`, `@tanstack/react-virtual` and
  `recharts` remain `dependencies`. No new dependency is added.
- `vite.config.ts` stays the app and Vitest config, including the demo build output directory
  (`dist-demo/`) and `test` settings. A new `vite.lib.config.ts` builds the library in ES
  module format from `src/index.ts` and `src/styles.css` with `cssCodeSplit: true` so the
  stylesheet is emitted as `styles.css` and no empty JS chunk is written for it; runtime
  dependencies are externalized.
- A new `tsconfig.build.json` emits declarations only into `dist/` from
  `src/ui/OpencellViewer.tsx` and the modules it reaches, excluding tests and test helpers.
  The component's declaration is self-contained, so the package `types` entry points at
  `dist/ui/OpencellViewer.d.ts` and resolves under `NodeNext` as well as bundler resolution.
  `npm run build` runs the type check, library build and declaration emit.
  `npm run build:demo` builds the demo app; `npm run dev` and `npm test` are unchanged. Add
  `/dist-demo/` to `.gitignore`.
- `CHANGELOG.md` gets one user-facing entry. `README.md` documents installation, the
  `OpencellViewer` usage with a sized container and `opencell/styles.css`, the optional host
  Mantine provider, and that choosing/saving files belongs to the host.

## Tests

- Existing `App.test.tsx`, `Grid` and editor tests keep covering the demo and its saving.
- Add `src/ui/OpencellViewer.test.tsx` for the embedding behavior: a host file renders its
  first sheet, tabs and zoom controls appear, a bad file shows the error, a slow file shows
  the opening state, a newer file wins over an in-flight older read, `null` shows the empty
  state, editing and zoom reset when the file changes, in-memory editing works, no open/save
  controls appear, and a chart renders without a host provider.
- Add `src/package.test.ts` for the package contract: metadata exports the viewer entry and
  style entry, declarations are declared, files are limited to built output, and importing
  the entry exposes no save operation.
- Verify the built artifact with `npm run build`, `npm pack --dry-run` (contents limited to
  dist plus the standard package files) and a quick consumer import/type check in `.tmp/`.

## Risks and accepted limits

- The public entry is deliberately small; if consumers need reader/model access later, that
  is a separate API decision.
- The package carries Mantine as a dependency rather than a peer; a host on another Mantine
  major version gets its own nested copy and may not share its theme. Revisit if that need
  appears.
- The theme fallback only activates when no outer Mantine context exists; it does not try to
  merge a host theme. This is recorded in the threat model.
