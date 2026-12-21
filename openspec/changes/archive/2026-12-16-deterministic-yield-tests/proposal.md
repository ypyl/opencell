# Yield tests use a deterministic clock (L0)

## Why

The yielding tests prove the reader gives the page a turn only by relying on the 24 ms work
budget expiring during a 20k- or 60k-cell fixture. On a faster machine the fixture can finish
inside the budget, the `setTimeout` heartbeat never runs, and the test fails even though the
reader is correct.

This keeps the requirement **Opening a workbook keeps the page responsive** intact: the
reader's behaviour does not change, only how the test makes the budget expire.

## What Changes

- Add a test-only clock that advances the cooperative budget on the first check, so every
  yielding test reaches its yield deterministically.
- Use it in the legacy, HTML and `.xlsx` yield and abort tests and shrink those fixtures,
  since they no longer need to be slow to prove the yield.

## Routing

0. **Does observable behavior change?** No, the product code is unchanged.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: the tests still fail when the yielding path is
   removed, and no longer depend on elapsed wall time.
3. **Does anything outside the change depend on it?** No.
