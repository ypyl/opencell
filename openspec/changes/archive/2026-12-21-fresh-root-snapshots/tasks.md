# Tasks

## 1. Record the fresh-root snapshot decision

- [x] 1.1 Add ADR 0013, mark ADR 0012 superseded, and add the ADR index row.
  Verify: `adr/README.md` names 0013 and ADR 0012 points to 0013.
- [x] 1.2 Update `AGENTS.md` Cutting a release and remotes reference for fresh
  root snapshots.
  Verify: the rule says fresh root, no parent, force-push to snapshot trunk,
  and delete the previous snapshot release and tag once live.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
