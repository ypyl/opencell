# Threat model

## Assets

- The contents and appearance of a workbook the host supplies, including customer or
  personal data inside cells, charts and pictures.
- The host page's DOM and state, where the viewer renders untrusted file content.
- The published package contents, which must not carry source fixtures, test data or
  credentials.

## Entry points and trust boundaries

- The host passes a `File` object into `OpencellViewer`; the viewer reads it with the existing
  readers and never sends its bytes, name or cell values over the network.
- The browser boundary stays the same as the demo app: workbook bytes are untrusted input,
  existing limits, XML validation and link scheme checks apply unchanged.
- The package boundary: `npm pack`/`npm publish` takes built output from this repository into
  a consumer's dependency tree. No new runtime network call, store or secret is introduced.
- The demo saves through internal code only; the package exposes no save path.

## Threats

| # | Threat | Path | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| 1 | Malicious workbook content reaches the host DOM through cell text, shape text or links | Host -> `File` prop -> readers -> viewer DOM | Low | High | Reuse existing escaped React rendering, link scheme allow-list and bounded readers; component tests check the embedded path. |
| 2 | A stale or cancelled read replaces the current file or updates an unmounted viewer | Host changes `file` prop while a read is in flight | Medium | Medium | Abort the controller and guard results with a sequence check in the viewer effect; test the newer file wins and unmount cleanup. |
| 3 | A huge or malformed workbook freezes or crashes the host page | Host -> `File` prop -> `readWorkbook` | Medium | Medium | Existing limits, validation and cooperative yielding stay in front of the component; do not expose an unbounded new read path. |
| 4 | Publishing includes source tests, corpus references or scratch files | `npm pack` -> tarball | Low | Medium | Limit package files to built output; verify tarball contents in tasks. |
| 5 | A host's CSS or theme is silently overridden by a nested theme provider | Host renders `OpencellViewer` inside its own theme | Low | Medium | Use the host provider when present and only create a fallback when absent; test both paths where practical. |
| 6 | The component introduces a save path the package should not expose | Package import -> exports | Low | Medium | Export only the viewer and its props; a package test asserts no save operation is exported. |

## Accepted risks

| Risk | Why accepted | Who accepted | Revisit when |
|---|---|---|---|
| The viewer inherits the host page's CSS and browser capabilities | Same-origin host already controls the page and the component needs the host's layout and theme | Product decision (host owns page) | If the viewer is embedded in a third-party or sandboxed page |
