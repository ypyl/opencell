# Tasks

## 1. Resolve custom indexed colours

- [x] 1.1 Read `<colors><indexedColors>` from styles.xml into a resolved palette in `src/xlsx/theme.ts`.
- [x] 1.2 Accept an optional workbook palette in `resolveColor` and pass it from `styles.ts` and conditional fragment reading.

## 2. Verification and integration

- [x] 2.1 Add an appearance test proving custom indexed fill and font colours are drawn, plus a theme test for the palette reader.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
