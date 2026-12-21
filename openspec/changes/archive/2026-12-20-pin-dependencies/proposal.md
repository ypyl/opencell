# Pin installed dependencies to exact versions (L0)

## Why

`package.json` currently declares runtime and development dependencies with
caret ranges such as `@mantine/charts: ^9.9.1`. `package-lock.json` fixes the
versions used in this repository, but the published package manifest tells npm
consumers to accept newer minor and patch releases automatically. The user
wants the package to require the exact dependency versions that were tested.

## What Changes

- Replace every caret range in `dependencies` and `devDependencies` with the
  exact version currently locked and installed (for example `9.9.1`).
- Update the root manifest entries in `package-lock.json` to the same exact
  versions without changing resolved transitive packages.
- Add a test that keeps runtime and development dependency specs exact and
  verifies the lockfile root matches `package.json`.
- Add an Unreleased changelog entry for the published package change.

`peerDependencies` stay as `^19.2.0` ranges because they express the React
versions a host application may supply; pinning a peer to one React patch
would unnecessarily reject compatible hosts.

## Routing

0. **Does observable behavior change?** No requirement moves: the component
   API and workbook behavior stay the same; packaging now requests fixed
   dependency versions instead of automatically accepting later minor/patch
   releases.
1. **Can it be undone easily?** Yes. One commit restores the ranges.
2. **Can a machine prove it correct?** Yes. A script test asserts that every
   runtime and development dependency in `package.json` is an exact version and
   matches the root entry in `package-lock.json`; `scripts/verify.sh` runs it.
3. **Does anything outside the change depend on it?** No new dependency or
   public API change; the published package continues to expose the same
   exports and keeps the same peer compatibility.
