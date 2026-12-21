# Design: GitHub OIDC trusted publishing for opencell

## Workflow

`.github/workflows/publish.yml` runs when a tag matching `opencell-v*` is
pushed. It has `contents: write` and `id-token: write`, runs on
`ubuntu-latest`, and has no npm token environment variable.

The publish job:

1. Checks out the tag with full history and installs Node 24. The publish
   runner needs npm 11.5.1 or newer for OIDC; the local toolchain stays on Node
   22.
2. Points npm at `https://registry.npmjs.org/` through a temporary
   `NPM_CONFIG_USERCONFIG` `.npmrc` instead of `actions/setup-node`'s
   `registry-url`, which writes a token placeholder.
3. Runs `scripts/check-release.mjs "$GITHUB_REF_NAME"` to parse
   `opencell-v<semver>` and confirm `CHANGELOG.md` has the matching
   `## opencell-v<semver>` heading, then sets the version from the tag with
   `npm version "$version" --no-git-tag-version --allow-same-version`.
4. Fetches `master` and requires the tagged commit to be its tip.
5. Runs `npm ci`, `npm run lint`, `npm run build`, and `npm test`.
6. Pushes the tag to npm unless that version already exists:

```bash
if npm view "opencell@$version" version >/dev/null 2>&1; then
  echo "opencell@$version already exists; skipping publish"
else
  npm publish --access public
fi
```

7. Waits for the version to resolve in the registry, installs it in a temporary
   directory, and imports `OpencellViewer` from the installed package. The
   smoke also checks that `opencell/styles.css` exists in the installed package.
8. Creates or reuses the GitHub release for the tag with generated notes.

## Trusted publisher

On npmjs.com for package `opencell` → Settings → Publishing access / Trusted
Publishing:

- Publisher: GitHub Actions
- Organization or user: `ypyl`
- Repository: `opencell`
- Workflow filename: `publish.yml`
- Environment name: empty
- Allowed actions: `npm publish` (dist-tag management is not needed)

The package had to exist before npm accepted this configuration, so the
one-time bootstrap publish of `opencell@0.1.1` from the `opencell-v0.1.1` tag
is complete. The remaining sequence is:

1. Configure the trusted publisher above for `ypyl/opencell` / `publish.yml`.
2. Merge the workflow change and cut the next release, `opencell-v0.1.2`,
   from a clean `master`.
3. Confirm the workflow run is green, `npm view opencell@0.1.2` shows the
   version, the tarball has a provenance attestation tied to `ypyl/opencell`,
   and the GitHub release exists.

After the OIDC release succeeds, the npm package's publishing access should
require 2FA and disallow bypass-2FA tokens; no npm token needs to be created or
stored.

## Package metadata

`package.json` gains:

- `repository`: `git+https://github.com/ypyl/opencell.git`
- `homepage`: `https://github.com/ypyl/opencell#readme`
- `bugs`: `https://github.com/ypyl/opencell/issues`

npm requires `repository.url` to match the GitHub repository for OIDC
publishing. No dependency or runtime code changes.

## Release check script

`scripts/check-release.mjs <tag>` accepts only `opencell-v<major>.<minor>.<patch>`,
checks the exact heading `## opencell-v<version>` in `CHANGELOG.md`, and prints
the version for `GITHUB_OUTPUT`. Invalid tags or missing headings exit non-zero.
Unit tests use temporary folders so they do not read the live changelog.

## Rollback

If a publish fails before upload, fix the workflow/tag and retry; no version is
consumed. If a bad version publishes, deprecate it (`npm deprecate`) and publish
a corrected version; npm versions are immutable. If OIDC is unavailable, a
release can still be published manually with the account's security key while
the workflow is fixed. No long-lived token secret is stored to revoke.

## Tests

`scripts/check-release.test.mjs` covers accepted tag parsing, wrong tag format,
and a missing changelog heading. `bash scripts/verify.sh` runs the repository
checks and the existing lint/build/test commands. The verification release is
the end-to-end test of OIDC publishing, registry smoke and GitHub release.
