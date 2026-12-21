# Tasks

## 1. Refuse oversized files before reading

- [x] 1.1 Check `file.size` against `LIMITS.fileBytes` in
  `src/ui/viewer-state.ts` before calling `file.arrayBuffer`.
- [x] 1.2 Add a regression test in `src/ui/OpencellViewer.test.tsx` for an
  oversized file whose `arrayBuffer` is not called.
  Verify: `npx vitest run src/ui/OpencellViewer.test.tsx` passes.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
