# Wait longer for npm to expose a published version (L0)

## Why

The first `opencell-v0.1.2` Publish run published the package with OIDC and
provenance, then failed its smoke step because `npm view opencell@0.1.2`
still returned 404 while npm processed the release for about five minutes.
The step only waited 20 attempts of 10 seconds (about 200 seconds); rerunning
the same run passed once the registry had caught up.

## What Changes

- Raise the smoke wait to 60 attempts of 10 seconds (about 10 minutes).
- Leave the publish, tag, smoke proof and GitHub release behavior unchanged.

## Routing

0. **Does observable behavior change?** No requirement moves: this restores
   the existing publish workflow's ability to wait for the registry before
   smoking the published package.
1. **Can it be undone easily?** Yes. One commit changes the retry count back.
2. **Can a machine prove it correct?** Yes. The workflow YAML parses, the
   existing idempotent publish run exercises the smoke step, and
   `scripts/verify.sh` checks the repository.
3. **Does anything outside the change depend on it?** No package API or
   external trust contract changes; the trusted publisher still names the same
   `publish.yml` workflow.
