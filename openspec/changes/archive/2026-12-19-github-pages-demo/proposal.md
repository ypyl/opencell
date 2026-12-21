# Host the demo app on GitHub Pages (L2)

## Why

`opencell` can open `.xlsx` and `.xls` workbooks in the browser, but the
default Vite demo only runs from a local checkout. A user who wants to try it
has to install Node, dependencies and run `npm run dev`. The repository is
public on GitHub and Actions are enabled, so GitHub Pages can host the static
demo at `https://ypyl.github.io/opencell/`.

The current demo build emits root-absolute `/assets/...` URLs, which break
under the `/opencell/` project path. Publishing the demo also commits to a
public hosting environment and must keep the existing privacy promise: files
are read in the tab and never uploaded.

No product requirement moves: the `workbook-viewing` requirement **A workbook
is opened from the user's device** and its scenario **sends no part of the
workbook over the network** stay intact.

## What Changes

- Build the demo with relative asset URLs so it works at the GitHub Pages
  project path.
- Add `.github/workflows/pages.yml` to lint, build the demo, test, upload
  `dist-demo` and deploy to GitHub Pages on `master` pushes and manual runs,
  using GitHub's Pages permissions with no stored secrets.
- Enable GitHub Pages with GitHub Actions as the source.
- Link the hosted app from `README.md`, and record the new hosted environment
  in `AGENTS.md` and `REPO-FACTS.md`.

Impact: `vite.config.ts`, `.github/workflows/pages.yml`, `README.md`,
`AGENTS.md`, `REPO-FACTS.md`, `adr/0011-host-demo-on-github-pages.md` and
`adr/README.md`; the npm library build and package contents are unchanged.

## Capabilities

**New Capabilities**: none. The app already opens workbooks locally.

**Modified Capabilities**: none. The change adds a static deployment of the
existing demo app.

## Routing

0. **Does observable behavior change?** No product requirement moves: the
   existing static demo is hosted at a public URL and still opens files
   locally without uploading them.
1. **Can it be undone easily?** Yes. Remove the workflow or disable Pages; no
   data, API or package version changes.
2. **Can a machine prove it correct?** Yes. `npm run build:demo` must emit
   relative asset URLs, the Pages workflow must run green, and a browser smoke
   on the published URL must open a public workbook. `bash scripts/verify.sh`
   covers the repository checks, lint, build and tests.
3. **Does anything outside the change depend on it?** Yes. The GitHub Pages
   site configuration, deployment URL and workflow permissions are external
   contracts, which makes this L2.

Decision: [ADR 0011](../../adr/0011-host-demo-on-github-pages.md).

## Assumptions

| Assumption | Trigger to revisit |
|---|---|
| GitHub Pages is available on the public `ypyl/opencell` repository. | Pages is unavailable or disabled for the account; use an alternate static host or keep the local demo. |
| The project site is served at `/opencell/`. | A custom domain or user site is chosen; adjust only the Pages configuration and README link. |
| `npm run build:demo` produces only static assets that need no server. | The demo starts depending on server APIs; add a server deployment decision first. |
| Public fixtures are not needed in the deployed site. | A demo sample must be hosted; review its data and add it to the change first. |

## Out of scope

- A custom domain, CDN, analytics or server-side rendering.
- Hosting private fixtures or user uploads.
- Publishing the npm package through Pages.
- Replacing the release workflow.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-19
- Artifact: adr/0011-host-demo-on-github-pages.md sha256:e8d4a6478bae3524a5197ad7542dbcab0a738d89519955e3e87cf4fc0ddd197f
- Artifact: openspec/changes/github-pages-demo/proposal.md sha256:b77b9fecde8897b89c518d10cf976c46f27c9729f2d8478b9d73a0fd773b1813
- Words: "approve"
