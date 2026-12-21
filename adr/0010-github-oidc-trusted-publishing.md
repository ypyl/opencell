# 0010. Publish opencell from GitHub Actions with OIDC

- Status: Accepted
- Date: 2026-12-19

## Context

`opencell@0.1.1` is now on the npm registry after a one-time manual bootstrap
publish with the account's security key. Repeating that flow for every release
needs proof of presence, has no repeatable provenance tying a tarball to
GitHub, and cannot run from a pushed tag. The `ypyl/pi-to-code` repository now
publishes `pi-to-opencode` through npm trusted publishing over GitHub Actions
OIDC, with no stored npm token.

npm requires a package to exist before a trusted publisher can be configured,
which is why `0.1.1` was published first. Now npm can trust the GitHub workflow
and authorize every later release through OIDC.

The package is a React component, not a CLI. A publish workflow has to build
the library, run lint, build and tests, publish with provenance, install the
published package and check its public entry point, and create the GitHub
release. npm also requires `repository.url` in `package.json` to match the
GitHub repository for trusted publishing.

## Decision

We will publish future opencell releases from `.github/workflows/publish.yml`,
triggered by tags named `opencell-v<semver>`. The publish job runs on Node 24
(npm CLI 11.5.1 or newer), requests `id-token: write` for OIDC and
`contents: write` for the GitHub release, and stores no npm token.

The workflow validates the tag against `CHANGELOG.md`, requires the tagged
commit to be the trunk tip, writes the tag version into `package.json`, runs
lint, build and tests, publishes with provenance, smoke-installs the published
package, and creates the GitHub release. Publishing is idempotent: an existing
version skips `npm publish` and continues to the smoke and release steps.

On npmjs.com, the trusted publisher for `opencell` is GitHub Actions,
organization/user `ypyl`, repository `opencell`, workflow filename
`publish.yml`, with no environment, allowing `npm publish`. No further
manual publish is part of the release path; the next release verifies the
OIDC path.

`package.json` gains repository, homepage and bugs metadata pointing at GitHub.

## Consequences

- Releases run from a pushed tag with no long-lived npm credential in the
  repository or GitHub secrets.
- npm provenance ties every published tarball to the repository, commit and
  workflow.
- Renaming the workflow file or the repository requires updating the npm
  trusted publisher configuration.
- The publish job must stay on Node 24 or another npm CLI 11.5.1 or newer.
- The one-time `0.1.1` bootstrap is complete; later releases use OIDC without
  a manual security-key publish unless OIDC fails.
- If OIDC fails, a release can still be published manually while the workflow
  or trusted publisher is corrected.

## Alternatives

- **Keep publishing manually with the security key.** Every release depends on
  a local session, has no repeatable provenance, and cannot run from a tag.
- **Store an npm automation token in GitHub secrets.** A long-lived credential
  with publish rights is unnecessary now that OIDC trusted publishing exists.
- **Use staged publishing for every release.** It adds a manual approval step
  after every tag; trusted publishing with direct publish is enough for this
  single-maintainer package.
- **Publish to GitHub Packages instead.** Consumers would need registry
  authentication; npm is the public install path for a React package.
