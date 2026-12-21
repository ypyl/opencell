# Tasks

## 1. Add package metadata and release checks

- [x] 1.1 Add GitHub repository, homepage and bugs metadata to `package.json`.
  Verify: `repository.url` is `git+https://github.com/ypyl/opencell.git`.
- [x] 1.2 Add `scripts/check-release.mjs` to validate `opencell-v<semver>` tags
  against `CHANGELOG.md`.
  Verify: invalid tags and missing changelog headings exit non-zero; valid
  tags print the version.
- [x] 1.3 Add `scripts/check-release.test.mjs` covering valid, malformed and
  missing-changelog cases.
  Verify: `node --test scripts/check-release.test.mjs` passes.

## 2. Add the publish workflow and record the trust model

- [x] 2.1 Add `.github/workflows/publish.yml` on Node 24 with OIDC
  `id-token: write`, tag/changelog and trunk checks, lint, build, test,
  idempotent publish, published-package smoke and GitHub release creation.
  Verify: workflow has no npm token reference and `bash -n`/YAML checks pass.
- [x] 2.2 Update `AGENTS.md` Secrets and `REPO-FACTS.md` with the GitHub repo
  facts and OIDC release model; record the new ADR index row.
  Verify: `bash scripts/check-change.sh` passes with the ADR Proposed until
  approval, then Accepted after approval.

## 3. Apply and verify the change

- [x] 3.1 Run `review-change` and `bash scripts/verify.sh`; fix all Must-fix
  findings.
  Verify: `bash scripts/verify.sh` exits 0 with lint, build and tests green.
- [ ] 3.2 Confirm the one-time `opencell@0.1.1` bootstrap publish is live,
  then configure the npm trusted publisher for `ypyl/opencell` and
  `publish.yml`.
  Verify: `npm view opencell@0.1.1 version` returns `0.1.1` and the npm trusted
  publisher settings name `publish.yml`.
- [ ] 3.3 Cut the verification release `opencell-v0.1.2` and confirm the
  GitHub OIDC run publishes, smokes and creates the GitHub release without a
  stored npm token.
  Verify: green Publish run, registry version with provenance, and a GitHub
  release page.
