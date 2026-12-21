# Tasks

## 1. Scrub docs and tests

- [x] 1.1 Replace private workbook, sheet and table names in tracked markdown and test comments with neutral descriptions, and rewrite `REPO-FACTS.md` without the local path or employer details; verify a tracked-file grep finds none of the private terms.
- [x] 1.2 Add neutral fixture aliases to `src/test/corpus.ts` and update corpus tests to use them, keeping the alias mapping in the external corpus folder; verify the corpus tests pass with `OPENCELL_FIXTURES` set.
- [x] 1.3 Recompute recorded artifact hashes for redacted archived proposals and ADRs; verify `node scripts/gate.mjs <name> --verify` passes for every archived change.

## 2. Integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
