# Tasks

Each task names how completion is verified.

- [x] 1.1 Add an internal viewer state context and have `OpencellViewer` use provided state
  when present while keeping its own state standalone. Verified by: existing component tests
  and App tests.
- [x] 1.2 Render `OpencellViewer` in the demo App's main area while the header keeps Save a
  copy through the shared state. Verified by: `src/App.test.tsx`, including the Save a copy
  integration test.
- [x] 1.3 Run `bash scripts/verify.sh` and archive the change. Verified by:
  `scripts/check-change.sh` and the archive commit.
