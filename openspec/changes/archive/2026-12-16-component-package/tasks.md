# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Extract the viewer state from `App.tsx` into a shared internal hook with file
  reading, cancellation, reset, edits, selection and zoom. Verified by: existing App tests
  and the new embedded viewer tests.
- [x] 1.2 Split the viewer body from the demo header and keep the demo's Save a copy path
  internal. Verified by: existing `App.test.tsx`, a new App test that edits a cell and checks
  the downloaded copy reads back with the edit, `save.test.ts` and the demo build.
- [x] 2.1 Create `src/index.ts` and `src/ui/OpencellViewer.tsx` with the `file` prop and the
  stylesheet entry; add the fallback theme provider and shared body. Verified by: the
  embedded viewer scenario tests in `src/ui/OpencellViewer.test.tsx`:
  - `shows the first sheet of a file supplied by the host`
  - `shows the sheet tabs and zoom controls inside the embedded viewer`
  - `shows an error inside the embedded viewer when the supplied file cannot be read`
  - `shows that the supplied file is opening while it is read`
  - `opens the newer file when the host supplies another before the first is read`
  - `shows the empty state when the host supplies no file`
  - `resets edits and zoom when the host supplies another file`
  - `draws no open or save controls in the embedded viewer`
  - `keeps a cell edit in memory without a save control`
  - `draws the viewer and its charts without a surrounding theme provider`
- [x] 2.2 Add the package metadata, library config, declaration config, styles entry and demo
  build script; add `/dist-demo/` to ignore rules. Verified by: `npm run build`,
  `npm run build:demo`, `npm pack --dry-run` listing only built output plus standard package
  files, and a consumer import/type check in `.tmp/` under `NodeNext` resolution.
- [x] 2.3 Add package contract tests in `src/package.test.ts`:
  - `provides the viewer and its styles from the package`
  - `exposes no save operation from the package`
- [x] 3.1 Update `README.md` with install and host usage, and add one `CHANGELOG.md` entry
  under `## Unreleased`. Verified by: reading the new documented example against the package
  exports.
- [x] 3.2 Run `bash scripts/verify.sh`, `review-change`, and confirm the threat-model
  mitigations are covered. Record the exact commands and results in the archive commit.
- [x] 3.3 Archive the change and merge it through the repository loop; record the delta spec
  merge and update the durable `workbook-viewing` spec. Verified by: `scripts/check-change.sh`
  and the archive commit.
