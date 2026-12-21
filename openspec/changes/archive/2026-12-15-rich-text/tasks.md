# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Read the runs of a shared string and of an inline string, with weight, slant,
  underline, strike, size and colour resolved. Verified by: `src/xlsx/rich-text.test.ts`.
- [x] 1.2 Carry the runs on the cell only when there is more than one, so a plain string
  costs nothing. Verified by: a plain string having no runs.
- [x] 1.3 Draw each run inside the cell's text. Verified by: `draws each run of a cell in
  the font that run states` and `draws a plain string as one piece of text`.
- [x] 1.4 Note the legacy gap in `REPO-FACTS.md`.
- [x] 1.5 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  wait for green, merge.
