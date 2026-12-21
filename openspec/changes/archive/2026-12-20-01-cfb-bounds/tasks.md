# Tasks

## 1. Bound compound-file reads

- [x] 1.1 Add file-size, header, sector-shift, declared-size and allocation-table
  bounds to `src/cfb/read.ts`.
  Verify: `root.size` and `entry.size` are checked against
  `LIMITS.uncompressedBytes`, DIFAT/FAT sectors cannot repeat, and `fatCount`
  is bounded by the file's sector count.
- [x] 1.2 Add regression tests in `src/cfb/read.test.ts` for a 4 GB root
  declaration, a 4 GB stream declaration, and a repeating DIFAT sector.
  Verify: `npm test -- src/cfb/read.test.ts` passes and each case rejects with
  a workbook error instead of allocating or looping.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and all tests pass.
