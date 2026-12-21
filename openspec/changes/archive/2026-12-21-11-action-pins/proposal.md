# Pin GitHub Actions to full commit SHAs (L0)

## Why

The publish workflow can publish the package with an OIDC identity and write
repository contents, yet both workflows reference actions by mutable major
tags. A retagged or compromised action would run with those permissions. This
is the final child of the `security-limits` goal.

## What Changes

- Pin checkout, setup-node, configure-pages, upload-pages-artifact and
  deploy-pages to the commit SHAs their current major tags resolve to, with
  the major version in a comment.
- Add a script test that fails when a workflow references a remote action
  without a 40-character commit SHA.

## Routing

0. **Does observable behavior change?** No product behavior moves; the same
   action versions run. The workflow only becomes resistant to a moved tag.
1. **Can it be undone easily?** Yes, one commit restores the tag references.
2. **Can a machine prove it correct?** Yes, `scripts/action-pins.test.mjs`
   checks every remote `uses:` line in `.github/workflows`, and
   `bash scripts/verify.sh` runs the script tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.
