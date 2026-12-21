# Publish opencell from GitHub Actions with OIDC (L2)

## Why

`opencell@0.1.1` is on npm after a one-time manual bootstrap publish with the
account's security key. Repeating that for every release needs proof of
presence, leaves no provenance tying a tarball to GitHub, and cannot run from a
tag. The sibling project `pi-to-opencode` now publishes through npm trusted
publishing over GitHub Actions OIDC without a stored npm token; opencell should
use that release model.

The viewer API and `workbook-viewing` behavior stay unchanged; this changes
how a release reaches the registry.

## What Changes

- Add `.github/workflows/publish.yml`, triggered by `opencell-v*` tags, with
  OIDC trusted publishing, Node 24, release/changelog and trunk-tip checks,
  lint, build, tests, provenance, a published-package smoke test and a GitHub
  release.
- Add a small release-tag checker and tests for it.
- Add repository, homepage and bug links to `package.json` so npm can associate
  the package with `ypyl/opencell`.
- Record the new credential model in `AGENTS.md` and `REPO-FACTS.md`.
- Configure the npm trusted publisher for `ypyl/opencell` and `publish.yml`
  now that the bootstrap package exists, then verify the next release publishes
  through OIDC.

No spec delta is needed: this does not change the product viewer or any
existing `workbook-viewing` requirement.

## Capabilities

**New Capabilities**: none.

**Modified Capabilities**: none. The change is the release pipeline and npm
trust relationship.

## Impact

- `.github/workflows/publish.yml`: new tag-driven publish job.
- `scripts/check-release.mjs`, `scripts/check-release.test.mjs`: tag and
  changelog validation.
- `package.json`: GitHub repository metadata.
- `adr/0010-github-oidc-trusted-publishing.md`, `adr/README.md`: decision and
  index row.
- `AGENTS.md`, `REPO-FACTS.md`: release credential and repository facts.
- npmjs.com: trusted publisher settings for `opencell`.

## Routing

0. **Does observable behavior change?** No. The public component API and
   workbook behavior stay as they are.
1. **Can it be undone easily?** Yes. Remove the workflow and repository
   metadata and return to a manual publish; no version is published by the
   change itself.
2. **Can a machine prove it correct?** Yes. The release script has tests, the
   normal `scripts/verify.sh` checks lint/build/tests, and the next release run
   must publish, smoke, and create a release without an npm token.
3. **Does anything outside the change depend on it?** Yes. The npm trusted
   publisher record names this repository and workflow, and npm requires CLI
   11.5.1 or newer plus an existing package. That external contract makes this
   L2.

Decision: [ADR 0010](../../adr/0010-github-oidc-trusted-publishing.md).

## Assumptions

| Assumption | Trigger to revisit |
|---|---|
| npm accepts the trusted publisher for the existing `opencell` package. | npm rejects the configuration or publish with an auth error; correct the repository/workflow fields and retry. |
| Node 24 on GitHub-hosted runners ships npm 11.5.1 or newer and supports OIDC. | The workflow reports an old npm or missing OIDC support; install npm 11 explicitly. |
| `opencell@0.1.1` is the completed one-time bootstrap version. | The next release is verified against a different version; update the verification task. |

## Out of scope

- A separate CI workflow on every push.
- A GitHub environment or approval gate around publishing.
- Staged publishing and npm dist-tag management.
- npm publishing of the demo app or a second package.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-19
- Artifact: adr/0010-github-oidc-trusted-publishing.md sha256:d2b29088c095b64be3d0ff59749bb6fb6381eca3f48e2e725c52a4d338dd1d7d
- Artifact: openspec/changes/github-oidc-publishing/proposal.md sha256:b39e62722f253c2beb75a2c1ee96b0fe9dd8a68d42ec3e02404ff95b62c89447
- Words: "approve"
