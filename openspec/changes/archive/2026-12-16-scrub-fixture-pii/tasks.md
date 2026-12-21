# Tasks

## 1. Scrub the test

- [x] 1.1 Replace the personal name and email assertions in `src/html/corpus.test.ts` with generic checks for non-empty text, an email display and a `mailto:` link; verify a source grep finds none of the personal values.
- [x] 1.2 Run `npm test` and confirm the corpus test suite passes (or skips without `OPENCELL_FIXTURES` as designed), and run `bash scripts/check-change.sh`.

## 2. Integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
