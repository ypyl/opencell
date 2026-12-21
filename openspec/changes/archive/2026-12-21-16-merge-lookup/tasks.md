# Tasks

## 1. Cache row merge spans

- [x] 1.1 Cache merges covering each row inside the grid render in
  `src/ui/Grid.tsx` and use the cached spans in `coveredAt`.
- [x] 1.2 Run the merge and grid tests.
  Verify: `npx vitest run src/ui/Merge.test.tsx src/ui/Grid.test.tsx` passes.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
