# Stop hosted Actions runs (L0)

## Why

The GitHub account has used 1,800 of its 2,000 included Actions minutes this cycle, and
every change's verify workflow ran three platforms for several minutes each. The project is
a local-development repository with one developer; `scripts/verify.sh` on the local machine
already runs the same checks in one command, and CI adds a hosted bill for the same result.

The human asked to turn Actions off.

## What Changes

- The `verify` workflow is removed so a push starts no run.
- The CI block in `AGENTS.md` is emptied, as the contract says a project without a hosted
  runner declares none: the gate becomes local only, and a change is merged after
  `scripts/verify.sh` passes on this machine rather than after a hosted run.
- The repository's Actions setting is disabled, so nothing else can run workflows either.

## Routing

0. **Does observable behavior change?** No: the product is untouched.
1. **Can it be undone easily?** Yes, restore the workflow and refill the block.
2. **Can a machine prove it correct?** Yes: `scripts/check-change.sh` reads the empty block
   as "no CI declared, so the gate is local only", and a push starts no run.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `.github/workflows/verify.yml` is deleted; `AGENTS.md`'s CI block is emptied. No product
  code, no dependency, `scripts/verify.sh` and `scripts/ci-run.sh` stay for the day a hosted
  runner returns. `CHANGELOG.md` is not touched: it lists user-facing product changes only.
