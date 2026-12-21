# Threat model: hosted demo on GitHub Pages

Scope: serving the existing static `dist-demo` app at
`https://ypyl.github.io/opencell/` through GitHub Pages. One public repository,
one maintainer, no server and no stored credentials.

## Assets

- The public `opencell` source and built demo assets.
- The GitHub Pages deployment identity and the `github-pages` environment.
- The repository's workflow and branch controls.
- Users' workbook files, which must remain local and are never part of the
  site or its requests.

## Entry points and trust boundaries

1. A maintainer pushes to `master` or starts the Pages workflow manually.
2. GitHub Actions builds `dist-demo`, uploads an artifact and exchanges the
   workflow OIDC identity for a Pages deployment.
3. GitHub Pages serves only that static artifact publicly.
4. A visitor opens the page and chooses a local workbook; the browser reads the
   bytes locally.

No secrets are stored in the repository or workflow, and the site has no
backend, cookies or upload endpoint.

## Threats

| # | Threat | Path | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| 1 | A fork or pull request deploys malicious content to Pages | workflow trigger | Low | High | Only `push` to `master` and `workflow_dispatch` on this repository can deploy; PRs have no Pages write token. |
| 2 | A compromised workflow uses broad repository permissions | GitHub Actions token | Low | High | Permissions are limited to `contents: read`, `pages: write`, `id-token: write`; no npm or write-content token is requested. |
| 3 | A deployment runs concurrently and publishes an older build | Pages concurrency | Low | Medium | One `pages` concurrency group with `cancel-in-progress: false`; each run uploads and deploys its own artifact. |
| 4 | Private fixtures or user files leak through the deployed artifact | build inputs | Low | High | The artifact uploads only `dist-demo/`, which is built from tracked source; corpus files live outside the repo and no workbook is fetched by the site. |
| 5 | Users believe their workbook is uploaded when opening the page | browser UX | Low | High | The existing app reads `File` objects locally; the site has no upload/network endpoint. Threat-model and README keep the privacy behavior explicit. |
| 6 | A bad build breaks the public page | Pages deploy | Medium | Medium | Lint, demo build and tests run before upload; deployment is only from `master`; revert and redeploy is the rollback. |

## Accepted risks

| Risk | Why accepted | Who accepted | Revisit when |
|---|---|---|---|
| GitHub Pages is a third-party service that can be unavailable or changed | The project already uses GitHub for source and Actions; the demo is a convenience copy, not the npm package. | Yauhen Pyl | Pages terms or availability change, or the demo becomes a supported product surface. |
| The deployed demo is public and anyone can load it | The source is already MIT-licensed and public; no private data is in the artifact. | Yauhen Pyl | Private fixtures or a private host become a requirement. |
| A visitor's browser receives the app JavaScript | That is inherent to a browser-hosted app; workbooks stay local. | Yauhen Pyl | The app needs server-side capabilities. |
