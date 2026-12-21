# Sync the template process files and gate (L0)

## Why

The upstream `ai-first-template` moved from revision `3279dd1` to
`6f4c9bf`. Its new revision replaces the local gate page and HTTP server with a
printed review in the conversation plus explicit `--approve` and `--changes`
records, adds the oracle-method reference used by `fix-bug` and `review-change`,
adds the optional GitHub Actions verification workflow reference for bootstrap,
and adds the rule to re-run proof before claiming completion.

## What Changes

- Copy the changed template-owned process files from revision `6f4c9bf` so
  `scripts/` and `.agents/skills/` match the template byte for byte: the gate and
  its tests, `bootstrap`, `change-level`, `fix-bug`, `review-change`, and the two
  new reference files.
- Remove `.github/dependabot.yml`, which the template revision deletes.
- Port the template's matching contract wording into `AGENTS.md` and
  `openspec/config.yaml`, and move Project facts to the new template revision.
- No product behavior changes; the workbook-viewing behavior stays intact.

## Routing

0. **Does observable behavior change?** No. This syncs process files, skills,
   gate tooling, and project instructions. The product's workbook behavior is
   unchanged.
1. **Can it be undone easily?** Yes. One commit restores the previous process
   files and instructions.
2. **Can a machine prove it correct?** Yes. `scripts/template-diff.sh` proves the
   process files are byte-identical with revision `6f4c9bf`, the copied gate tests
   and `scripts/verify.sh` prove the gate and checks pass, and the recorded
   approval hashes still verify.
3. **Does anything outside the change depend on it?** No public package API or
   product contract changes; the repository's process contract is the
   `AGENTS.md` file being synced from the template.
