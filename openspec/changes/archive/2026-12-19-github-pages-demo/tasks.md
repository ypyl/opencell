# Tasks

## 1. Prepare the static demo build

- [x] 1.1 Set the demo Vite base to relative URLs for builds while keeping local
  dev on `/`.
  Verify: `npm run build:demo` writes `./assets/...` links in
  `dist-demo/index.html`.
- [x] 1.2 Serve `dist-demo` under `/opencell/` and confirm the app loads and
  opens a public workbook.
  Verify: browser smoke shows the viewer and its sheet tabs at the subpath.

## 2. Add and enable the Pages workflow

- [x] 2.1 Add `.github/workflows/pages.yml` for `master` pushes and manual
  runs with Pages OIDC permissions, lint/build:demo/test, artifact upload and
  deploy job.
  Verify: YAML parses; workflow has no stored secrets and only `dist-demo` is
  uploaded.
- [x] 2.2 Enable GitHub Pages with GitHub Actions as the source.
  Verify: `gh api repos/ypyl/opencell/pages` reports the workflow build type
  and `https://ypyl.github.io/opencell/`.

## 3. Document and verify

- [x] 3.1 Update `README.md`, `AGENTS.md` Environments and `REPO-FACTS.md`
  with the hosted demo URL and static-hosting facts.
  Verify: links and facts name only the public Pages site.
- [x] 3.2 Run `review-change`, the security checklist and
  `bash scripts/verify.sh`; confirm lint, demo/library builds and tests pass.
  Verify: `bash scripts/verify.sh` exits 0.
- [ ] 3.3 Archive, merge and push `master`, then watch the Pages workflow
  finish green and smoke the live URL with a public workbook.
  Verify: published URL loads and workbook cells/tabs draw without upload.
