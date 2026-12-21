# Tasks

Each task states how its completion is verified. The plan is not shown at the
gate, because the decision is the ADR and the summary in `proposal.md`.

## 1. The copy becomes a project

- [x] 1.1 Delete `.template/` and any `AGENTS.override.md`. Verified by:
  `git status` shows the tracked deletion, and the path is gone from the working
  tree.
- [x] 1.2 Record the template source, revision and date in Project facts.
  Verified by: the three lines carry the URL, the 40-character revision
  `3279dd1e3a59aa3e56139e8af70fff340503d2d2`, and `2026-12-13`.
- [x] 1.3 Keep the commit gate installed. Verified by: `git config --get
  core.hooksPath` prints `.githooks`, and `git ls-files -s` shows `100755` for
  the five scripts.
- [x] 1.4 Run `openspec update` so the generated skills match the installed CLI.
  Verified by: `bash scripts/check-change.sh` reports no skill drift.

## 2. The decision

- [x] 2.1 Write `adr/0001-zero-dependency-xlsx-reader.md` and add its row to
  `adr/README.md`. Verified by: the index table has one row that links the file.
- [x] 2.2 Write `threat-model.md` in this change folder. Verified by: every row
  names a path and ends in a mitigation or an accepted risk with a trigger.

## 3. The scaffold

- [x] 3.1 Create the Vite React TypeScript app. Verified by: `npm run build`
  exits 0 and writes `dist/`.
- [x] 3.2 Add Mantine 9 and TanStack Virtual, and delete the demo page, the
  logos, the counter and the default product name. Verified by: `grep -ri
  "vite\|count is\|react.svg" src index.html` finds nothing, and `npm run build`
  still exits 0.
- [x] 3.3 Add ESLint and Vitest with one test that mounts the app. Verified by:
  `npm test` reports one passing test file.
- [x] 3.4 Commit `package-lock.json`. Verified by: `git ls-files
  package-lock.json` prints the path.

## 4. The documents

- [x] 4.1 Replace `README.md` with the product README: what it is, who it is
  for, what it is not, how to run it, where to start. Verified by: those five
  questions are answered and no sentence describes the template.
- [x] 4.2 Fill **What this is** in `AGENTS.md` with the same paragraph. Verified
  by: the `<One paragraph` placeholder is gone.
- [x] 4.3 Fill every Project fact. Verified by: `bash scripts/verify.sh` reports
  no unfilled fact, then runs lint, build and test.
- [x] 4.4 Write the first `CONVENTIONS.md` entries. Verified by: each of the five
  sections holds at least one rule, and each rule names its trigger.
- [x] 4.5 Add `.editorconfig`, ignore `dist/` and `node_modules/`, and state the
  lockfile policy. Verified by: `git status` is clean after a build.
- [x] 4.6 Replace `LICENSE` with MIT naming opencell. Verified by: the file names
  opencell and the year 2026.
- [x] 4.7 Put the first entry under `## Unreleased` in `CHANGELOG.md` and remove
  the template's own entries. Verified by: the heading exists and no entry
  mentions the template.
- [x] 4.8 Record the format-neutral model rule in `CONVENTIONS.md`, under
  **Dependencies**: the model holds resolved appearance, never a reference into a
  format table, so a second reader adds a folder and not a branch. Verified by:
  the rule is there, and it names its trigger, which is a reader that resolves a
  style.

## 5. Ship it

- [x] 5.1 Declare the CI block with the four commands the template ships.
  Verified by: `bash scripts/check-change.sh` reports CI is declared.
- [x] 5.2 Run `bash scripts/verify.sh`. Verified by: exit 0, with the commands
  and their output recorded in the archive commit.
- [ ] 5.3 Archive, commit `feat` and `chore: archive`, push the branch, wait for
  the run, merge with `--no-ff`, push `master`. Verified by: `gh run list` shows a
  green run whose head is the merged commit.

5.3 is verified after this commit, by the green run and the merge that follow it. The archive commit message names both.
