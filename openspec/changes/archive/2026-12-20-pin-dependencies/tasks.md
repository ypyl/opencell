# Tasks

## 1. Pin dependency versions

- [x] 1.1 Replace caret ranges in `dependencies` and `devDependencies` in
  `package.json` with the exact locked versions.
  Verify: no caret or tilde remains in those two sections.
- [x] 1.2 Update the root dependency entries in `package-lock.json` to match
  `package.json` without changing locked transitive versions.
  Verify: `git diff package-lock.json` changes only the root range lines.
- [x] 1.3 Add an Unreleased `CHANGELOG.md` entry describing exact dependency
  pinning.
  Verify: entry sits above the `opencell-v0.1.2` heading.

## 2. Add the pin check and verify

- [x] 2.1 Add `scripts/dependency-pins.test.mjs` asserting runtime and
  development dependencies are exact and match the lockfile root.
  Verify: `node --test scripts/dependency-pins.test.mjs` passes.
- [x] 2.2 Run `bash scripts/verify.sh` and confirm checks, lint, build and tests
  pass.
  Verify: exit 0 with 480 product tests passed and 12 skipped.

## 3. Release and publish

- [ ] 3.1 Archive, merge and push `master`, then cut `opencell-v0.1.3` through
  the OIDC publish workflow.
  Verify: green Publish run, `npm view opencell@0.1.3` shows exact dependency
  versions and provenance, and the GitHub release exists.
