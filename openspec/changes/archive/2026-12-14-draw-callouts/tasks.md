# Tasks

## 1. Read the pointer

- [x] 1.1 Map `callout2` to a box with a pointer, keeping every other preset out. Verified
  by: a workbook with a callout and a star draws one shape and counts the other.
- [x] 1.2 Resolve the three points against the box and store them in pixels. Verified by:
  the pointer's tip lands where the adjustment values put it.

## 2. Draw it

- [x] 2.1 Draw the wedge under the box, both rotated together. Verified by: a callout in
  the grid carries a polygon and a rect inside one group.
- [x] 2.2 Add the callout to the kitchen-sink workbook and its snapshot, so the CI run
  covers it without the corpus.

## 3. Prove it on the file

- [x] 3.1 Compare the shapes sheet against LibreOffice. Verified by: the six boxes appear with
  their pointers, and the skip notice is gone from both Gantt sheets.
- [x] 3.2 Record in `REPO-FACTS.md` that those sheets now skip nothing.

## 4. Ship

- [x] 4.1 Add a `CHANGELOG.md` line. Verified by: it says what a reader can now see.
- [x] 4.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
