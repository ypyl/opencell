# Tasks

- \[x\] 1.1 Delete `.github/workflows/verify.yml`. Verified by: `git status` shows it removed
  and no file remains under `.github/workflows/`.
- \[x\] 1.2 Empty the CI block in `AGENTS.md`. Verified by: `scripts/check-change.sh` prints
  "no CI declared, so the gate is local only".
- \[x\] 1.3 Disable Actions on the repository with `gh api`. Verified by: reading
  `repos/ypyl/opencell/actions/permissions` back as `enabled: false`.
- \[x\] 1.4 Run `bash scripts/verify.sh` with the corpus set, archive, commit, push, merge.
