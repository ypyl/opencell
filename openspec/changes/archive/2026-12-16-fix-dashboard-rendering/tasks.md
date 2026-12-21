# Tasks

## 1. Conditional text comparisons

- [x] 1.1 Extend the conditional model's compare test value to text and handle equal/notEqual text comparison in `src/model/conditional.ts`; verify tests cover `"Use"` vs `"Don't Use"` and numeric thresholds unchanged.
- [x] 1.2 Parse quoted-string `<formula>` operands in `src/xlsx/conditional.ts`; add reader tests in `src/xlsx/conditional.test.ts` for cellIs equal/notEqual text rules and verify existing numeric/containsText/colorScale tests still pass.
- [x] 1.3 Add component coverage in `src/ui/Conditional.test.tsx` named for the new delta scenarios; verify `npx vitest run src/xlsx/conditional.test.ts src/ui/Conditional.test.tsx`.

## 2. Wrapped rows and links

- [x] 2.1 Add `fontStack` in `src/model/style.ts`, use pixel line height and the shared font stack in `Grid.tsx`, and pass font family plus border accounting through `read.ts` `growRow`/`defaultMeasure`; verify with wrapped-text tests that the predicted lines and rendered row fit without clipping.
- [x] 2.2 Render linked cells with the cell's wrap style and inherited colour in `Grid.tsx`; add `Link.test.tsx` coverage for wrapped multi-line link text and inherited colour; verify `npx vitest run src/ui/Link.test.tsx src/xlsx/appearance.test.ts src/xlsx/conditional.test.ts`.
- [x] 2.3 Add an Unreleased CHANGELOG entry naming the fixes; verify `bash scripts/check-change.sh`.

## 3. Integration

- [x] 3.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
- [x] 3.2 Run review-change and re-check the dashboard workbook in the browser against LibreOffice across the Summary and service tabs.
