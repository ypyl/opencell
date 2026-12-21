# The Commands fact names the repository as it is (L0)

## Why

`REPO-FACTS.md` still describes `.github/workflows/verify.yml` running `npm ci` on a hosted
runner, and that workflow and the hosted runner were removed in the previous change. A fact
the repository contradicts is removed or corrected.

## What Changes

- The Commands fact says hosted Actions are disabled and the gate is local.

## Routing

0. **Does observable behavior change?** No, a document correction.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** It is the document itself; the evidence is in it.
3. **Does anything outside the change depend on it?** No, so it is L0.
