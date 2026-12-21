# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

## 1. Read the colour

- [x] 1.1 Read `sheetPr/tabColor` in the sheet part and resolve it the way every other
  colour is resolved, so rgb, theme and tint all work. Verified by: `src/xlsx/tab.test.ts`.
- [x] 1.2 Carry it on the sheet as a resolved colour or null. Verified by: the same file
  reading a green and a themed colour.

## 2. Draw it on the tab

- [x] 2.1 Show a coloured bar on a tab whose sheet has a colour. Verified by:
  `draws the colour the file gives a sheet tab`.
- [x] 2.2 Leave a tab with no colour alone. Verified by: `draws no colour for a tab the
  file leaves uncoloured`.

## 3. Prove it on the file

- [x] 3.1 Open `a private workbook` and compare the tab
  strip with LibreOffice. Verified by: cyan and green tabs.
- [x] 3.2 Note the legacy gap in `REPO-FACTS.md`. Verified by: the fact naming the record and
  the corpus.

## 4. Ship

- [x] 4.1 Add a `CHANGELOG.md` line. Verified by: it says what a reader now sees.
- [x] 4.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 4.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
