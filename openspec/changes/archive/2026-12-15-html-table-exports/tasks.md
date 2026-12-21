# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Add the HTML table reader and route HTML-with-table bytes through `readWorkbook`.
  Verified by: `src/read.test.ts` and the new `src/html/read.test.ts`.
- [x] 1.2 Read worksheet metadata, cell text, links, styles, spans, row heights, column
  widths, hidden rows and gridlines. Verified by: the four scenario tests in
  `src/html/read.test.ts`.
- [x] 1.3 Open `an HTML export` and `a legacy OLE2 workbook` from the corpus. Verified by:
  `src/html/corpus.test.ts`.
- [x] 1.4 Check both files in the browser against LibreOffice: sheet text, links, styles,
  merges, sizes and gridlines; no external requests or scripts execute.
- [x] 1.5 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, update `REPO-FACTS.md`
  and the README corpus note, archive, commit, push, merge.
