# Tasks

## 1. The fixture

- [x] 1.1 Build one workbook carrying every feature the product draws. Verified by: the
  fixture reads back with a non-zero count for styles, merges, images, charts and
  conditional rules.
- [x] 1.2 Include a spilling label, a formula, a hidden row and a frozen row. Verified
  by: the same read reports them.

## 2. The snapshot

- [x] 2.1 Render the fixture and snapshot every visible cell's text and drawing.
  Verified by: the committed snapshot exists and the test passes against it.
- [x] 2.2 Prove the snapshot has teeth. Verified by: temporarily changing one cell's
  value fails the test, then restoring it.

## 3. Ship

- [x] 3.1 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 3.2 Archive, commit, push, wait for a green run, merge with `--no-ff`. Verified
  by: the run URL in the merge commit.

3.2 is verified after this commit, by the green run and the merge that follow it.
