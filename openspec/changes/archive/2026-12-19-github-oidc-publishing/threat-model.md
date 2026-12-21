# Threat model: opencell publishing through GitHub OIDC

Scope: publishing `opencell` from GitHub Actions with npm OIDC trusted
publishing instead of a local 2FA publish or a stored npm token. One
maintainer, one public npm package, one repository.

## Assets

- The npm package name `opencell` and its published versions, which users
  install into React apps.
- The npm trusted publisher record, which names the only workflow allowed to
  publish.
- The GitHub repository and `master` branch, which decide what a tag builds.
- The provenance attestation, which ties a tarball to a commit and workflow.
- The maintainer's npm account and security key.

## Entry points and trust boundaries

1. A maintainer pushes an `opencell-v*` tag to `ypyl/opencell`.
2. GitHub Actions issues a short-lived OIDC token scoped to that workflow.
3. npm verifies the OIDC token against the trusted publisher record and
   accepts the publish with provenance.
4. The workflow installs the published package from npm and creates a GitHub
   release.

No long-lived npm credential is stored in the repository, GitHub secrets, or
the workflow.

## Threats

| # | Threat | Path | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| 1 | Another repository or workflow is mistakenly trusted for `opencell` | npm trusted publisher settings | Low | High | Configure GitHub Actions for `ypyl/opencell`, workflow `publish.yml`, no environment; review after any rename. |
| 2 | A compromised GitHub account pushes a release tag | tag, workflow | Medium | High | Keep repository access minimal, review publish workflow changes, keep npm account security key/2FA, and inspect provenance/release runs. |
| 3 | A stolen OIDC token is replayed elsewhere | GitHub Actions | Low | High | OIDC tokens are short-lived, audience-bound, and never written to disk or logs. |
| 4 | The workflow is renamed and publishing stops or points elsewhere | repository/npm settings | Medium | Low | The filename is part of the trust contract; update npm settings together with a rename and verify with the next release. |
| 5 | Node 24's bundled npm is too old for OIDC | workflow runner | Low | Low | The publish job prints `npm --version`; update to npm 11.5.1+ explicitly if the runner image regresses. |
| 6 | A rerun publishes the same tag twice or hides a bad version | idempotent skip | Low | Medium | Skip only when the exact version already resolved; the smoke still checks the live tarball, and bad versions are deprecated. |
| 7 | Repository metadata points npm/provenance at the wrong repo | `package.json` | Low | Medium | `repository.url` is `git+https://github.com/ypyl/opencell.git`; npm rejects/does not provenance a mismatched repo. |

## Accepted risks

| Risk | Why accepted | Who accepted | Revisit when |
|---|---|---|---|
| npm is a third-party service that can be unavailable or compromised | Every public registry is; provenance, tag checks, and the lockfile limit the blast radius. | Yauhen Pyl | A second registry is required. |
| A bad published version remains installable | npm versions are immutable; deleting history breaks lockfiles. | Yauhen Pyl | npm changes its unpublish policy. |
| `0.1.1` was published manually once to bootstrap the package | npm required the package to exist before trusted publishing could be configured; the publish is complete. | Yauhen Pyl | npm supports OIDC trusted publishing for a brand-new package or `0.1.1` is found after property removal. |
| No GitHub environment approval gate on publish | One maintainer; tag push and npm account 2FA are the control points. | Yauhen Pyl | More maintainers or a higher-risk package are added. |
