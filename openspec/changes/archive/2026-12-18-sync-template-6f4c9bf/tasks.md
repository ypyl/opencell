# Tasks

## 1. Sync the template process files

- [x] 1.1 Copy the changed `.agents/skills` files and references and `scripts/gate.mjs` with its tests from revision `6f4c9bf`.
- [x] 1.2 Remove `.github/dependabot.yml`.

## 2. Align the project instructions and facts

- [x] 2.1 Port the matching `AGENTS.md` and `openspec/config.yaml` wording from the new template revision.
- [x] 2.2 Move `Template revision` to `6f4c9bf` and update `Template copied` to the sync date.

## 3. Verification and integration

- [x] 3.1 Run `bash scripts/template-diff.sh` against the recorded revision and `--head`, confirming byte-identical process files.
- [x] 3.2 Run `bash scripts/verify.sh` and confirm the gate tests, hashes, lint, build and all tests pass.
