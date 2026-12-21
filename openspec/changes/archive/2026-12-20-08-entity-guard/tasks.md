# Tasks

## 1. Share the XML guard

- [x] 1.1 Add a shared XML part parser in `src/xlsx/xml.ts` that refuses
  `<!DOCTYPE` with the existing workbook error and parses `application/xml`.
- [x] 1.2 Use it from `xlsx/read.ts`, `drawing.ts`, `charts.ts`, `links.ts`,
  `comments.ts` and `write.ts`; rethrow its refusal from the comments reader.
  Verify: no `parseFromString` call remains outside the shared helper and the
  HTML reader.
- [x] 1.3 Add DOCTYPE regression tests in `src/xlsx/images.test.ts` and
  `src/xlsx/comments.test.ts`.
  Verify: targeted tests pass and reject with `/external entity/`.
- [x] 1.4 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.
