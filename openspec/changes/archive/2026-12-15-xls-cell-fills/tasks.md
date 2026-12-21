# Tasks

- [x] 1.1 Fix XF fill parsing in the legacy reader and cover it with a reader test.
  Verified by: `src/xls/read.test.ts`.
- [x] 1.2 Fix MULBLANK's trailing last column and styles, and paint a row's missing cells
  from its ROW default XF. Verified by: the same reader tests.
- [x] 1.3 Check `a legacy export template` in the browser: rows 2 and 7 draw grey across
  columns A to K, including the empty ones.
- [x] 1.4 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  merge.
