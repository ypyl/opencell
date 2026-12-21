# 0011. Host the opencell demo app on GitHub Pages

- Status: Accepted
- Date: 2026-12-19

## Context

The default Vite build (`npm run build:demo`) already produces a static
single-page demo app in `dist-demo/` that opens `.xlsx` and `.xls` files in
the browser and keeps workbook bytes on the device. README currently tells a
developer to run it locally, so someone without the repository cannot try the
viewer.

The repository is public at `ypyl/opencell` and GitHub Actions are enabled.
A GitHub Pages project site would publish the demo at
`https://ypyl.github.io/opencell/` without adding a server or credentials.
The current demo build writes root-absolute asset URLs (`/assets/...`), which
break when the site is served from the `/opencell/` subpath.

Publishing a public demo is a new external service and deployment contract.
The app itself must keep reading the user's file locally and must never send
workbook data to Pages or anywhere else.

## Decision

We will host the demo app, not the library docs or fixtures, as a public GitHub
Pages project site at `https://ypyl.github.io/opencell/`.

`.github/workflows/pages.yml` will deploy on pushes to `master` and on manual
`workflow_dispatch`. The build job runs `npm ci`, lint, `npm run build:demo`
and tests, then uploads `dist-demo` with the official Pages actions. The deploy
job runs in the `github-pages` environment with the `pages: write` and
`id-token: write` permissions and no stored secrets.

The demo build will use relative asset URLs (`base: './'`) so the same static
output works at `/opencell/` or any subpath. The library build config is
unchanged. GitHub Pages will be enabled with GitHub Actions as its source.

README will link the hosted demo, and the environment fact will record that the
site is a static public build while test workbooks and user files remain
outside the repository.

## Consequences

- Anyone can open a workbook in the browser at a public URL without installing
  the repository or building the app.
- Every push to `master` refreshes the hosted demo; the published site carries
  the same public code as the repository and no private fixtures.
- GitHub Pages becomes a third-party dependency for the demo URL; a Pages
  outage does not affect the npm package or local use.
- A subpath build must keep relative asset URLs; moving to a custom domain or
  root site only changes the Pages configuration, not the app.
- No deploy credential is stored: Pages deployment uses GitHub's own workflow
  identity and environment.
- Rollback is a revert on `master` (redeploying the previous build) or
  disabling Pages; there is no user data to migrate.

## Alternatives

- **Publish a `gh-pages` branch from a local script.** Adds a second source of
  truth and a manual step that can drift from `master`; rejected.
- **Use Vercel, Netlify or a server.** Adds an account, configuration and
  external deploy dependency for a static file the browser can host itself;
  rejected.
- **Publish the whole repository as a Pages site.** Exposes process docs and
  tests rather than just the app, and is not the requested user experience.
- **Require users to run `npm run dev` locally.** Keeps contribution friction
  high for someone who only wants to open a workbook; rejected.
