# Tasks

## 1. Record the decision and rules

- [x] 1.1 Add ADR 0012 and its row in `adr/README.md`.
  Verify: `adr/README.md` links the ADR as the next number.
- [x] 1.2 Add the remotes to `AGENTS.md` Project facts with their field
  description, and state the snapshot release rule under **Cutting a release**.
  Verify: `AGENTS.md` names `origin` as the NAS full-history remote and
  `github` as the release snapshot remote.
- [x] 1.3 Record the cleanup evidence and split remote fact in `REPO-FACTS.md`.
  Verify: `REPO-FACTS.md` cites `git ls-remote` results from 2026-12-20.

## 2. Verify and archive

- [x] 2.1 Run `bash scripts/verify.sh` and confirm checks, lint, build and tests
  pass.
  Verify: exit 0 with checks passed, 480 tests passed and 12 skipped; the first
  run hit one Search timeout and the rerun passed.
- [x] 2.2 Archive the change, merge it to `master` on full history and push
  `origin` (NAS); do not push this working branch or the local tags to `github`.
  Verify: `git status -sb` is clean and `origin/master` contains the archive.
