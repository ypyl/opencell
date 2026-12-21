# Bootstrap opencell, a zero-dependency xlsx viewer for React (L2)

## Why

This repository is still the template: no product, no stack, no accepted
decision. The project starts now because every embeddable spreadsheet either
charges per developer and per domain, or gives the free tier everything except
the one part that matters, which is opening a real `.xlsx` file.

## What Changes

- The repository becomes a project: product README, **What this is**, Project
  facts, the first conventions, and one accepted decision.
- ADR 0001 chooses the stack and the rule that no third-party code parses a
  workbook.
- The scaffold is Vite, React 19, TypeScript, Mantine 9 for the chrome, TanStack
  Virtual for the grid, ESLint, and Vitest. The scaffolder's demo content is
  removed, not kept.
- CI is declared on GitHub Actions with the workflow the template already ships.
- No product behavior ships, so there is no delta spec: `skip_specs: true`.

## Capabilities

None. This change adds setup and a decision, not behavior. The first capability
arrives with the first feature change, the one that opens a workbook.

## Impact

- **Files replaced**: `README.md`, `LICENSE`, `CHANGELOG.md`.
- **Files filled**: `AGENTS.md` (**What this is**, Project facts, the CI block),
  `CONVENTIONS.md`, `.gitignore`.
- **Files added**: `.editorconfig`, `adr/0001-own-the-file-readers.md`,
  `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`,
  `tsconfig.json`, `src/`, `src/formats/` for the readers to land in, and
  `fixtures/` (empty until the first feature change).
- **Files removed**: `.template/`, and the scaffold's sample pages, logo, counter
  and default product name.
- **Contract another change could break**: none yet. The stack decision is the
  only thing later changes must respect, and ADR 0001 holds it.
- **Dependencies added**: `react`, `react-dom`, `@mantine/core`,
  `@mantine/hooks`, `@tanstack/react-virtual`, and dev tooling. No library reads
  a workbook, per ADR 0001.

## Routing

0. **Does observable behavior change?** No. There is no product yet to behave.
1. **Can it be undone easily?** Yes. One revert returns the copy to the template.
   There is no data, no published contract, and no deployment.
2. **Can a machine prove it correct?** Yes. `scripts/verify.sh` runs the
   template's invariant checks plus the declared lint, build and test commands,
   and CI runs the same script on a push. The scenario-test check does not apply,
   because this change has no scenarios.
3. **Does anything outside the change depend on it?** Yes. The stack and the
   no-parser rule bind every later change and every agent that reads this
   repository. That is why the level is L2 and the decision is an ADR.

## Answers

The ten topics the bootstrap interview covers. The human delegated the answers
with "answer questions as you know what project is about already", so the source
column says which answers came from the request and which were assumed. Every
assumed answer is repeated under **Assumptions** with a revisit trigger.

| # | Topic | Answer | Source |
|---|---|---|---|
| 1 | What it does | Opens `.xlsx` and legacy `.xls` workbooks in the browser and lets a user read and lightly edit them, with no parsing library and no commercial SDK. | request |
| 2 | Who it is for | Developers embedding a spreadsheet in a React app who will not pay per developer and per domain. The first user is the owner's own apps. | request |
| 3 | What it is not | Not a formula engine, not collaborative, not a chart or pivot authoring tool, not an Excel replacement, not a server. | assumed |
| 4 | Data | The user's own workbooks. They may hold financial or business data. A file is opened in the tab and never uploaded. Nothing about a workbook is written to the repository. | assumed |
| 5 | Load | One workbook at a time per tab, target 100k populated cells. First year: a handful of apps, tens of users, no server. | assumed |
| 6 | Platform | Web. A React component plus a demo app that exercises it. | request |
| 7 | Stack | React 19, TypeScript, Vite, Mantine 9 for chrome, TanStack Virtual for the grid, Vitest. No xlsx parser. | request and assumed |
| 8 | Where it runs | This machine only for now: a static build with no server, hostable anywhere later. | assumed |
| 9 | CI | GitHub Actions, using `.github/workflows/verify.yml`. The remote exists, so the block is filled. | assumed |
| 10 | Secrets | None. The product holds no credential, key or account. CI uses the default token. | assumed |

## Assumptions

| # | Assumption | Revisit when |
|---|---|---|
| A1 | The product licence is MIT, naming opencell. | Before the repository goes public. |
| A2 | Version 1 reads and displays; editing and export are separate changes. | The viewer runs on real files and the missing edit bites. |
| A3 | No formula recalculation. Show the value the file stored next to the formula. | A user edits a cell a formula reads and expects the total to move. Then a calculation engine is its own L2 decision. |
| A4 | Merged ranges, freeze panes, column widths, row heights and number formats are in version 1. Charts, pivot tables, images, conditional formats and VBA are not. | A real file in the fixture corpus renders wrong. |
| A5 | Browser floor is current Chromium, Firefox and Safari, which carry `DecompressionStream('deflate-raw')`. | A target browser lacks it, then ship a bundled inflate as its own change. |
| A6 | Writing `.xlsx` is out of scope, because a wrong write destroys formatting silently and no test would catch it. | A user needs to save. That is an L3 change with a round-trip audit. |
| A7 | Package manager is npm and `package-lock.json` is committed. | A CI runner or a workspace needs pnpm. |
| A8 | Workbooks are untrusted input, so limits are part of reading rather than a later hardening pass. | A file within the limits still exhausts memory or blocks the tab. |
| A9 | The legacy `.xls` format (BIFF8, Excel 97 to 2003) is supported, as its own reader behind the same model, sequenced after `.xlsx`. | A file from an older tool or a bank arrives and must open. |
| A10 | `.xlsb`, `.ods` and CSV are not in version 1. `.ods` is the cheapest of the three, because it is another zip with one XML part. | Someone brings a file in one of those formats. |
| A11 | An encrypted workbook is refused with a clear message, in both formats, because both arrive inside the same compound-file container. | A user needs a password-protected file. That is a cryptography decision, not a parsing one. |

## Out of scope

- A renderer, a parser, or any grid code. The scaffold ships an empty app.
- Recalculation, collaboration, charts, pivot tables, conditional formatting,
  images, and VBA.
- The legacy `.xls` reader itself. The decision to support it is recorded here;
  the reader is its own change, and it lands after `.xlsx` proves the model.
- `.xlsb`, `.ods`, CSV and encrypted workbooks.
- Writing a workbook back to disk, in any format.
- A hosted demo, a published package, and a deployed environment.

## Summary for the gate

**The product.** opencell is a spreadsheet component for React apps. It opens a
`.xlsx`, and a legacy `.xls`, by reading the container and the records itself,
draws the sheet on a virtualized grid styled with Mantine, and lets a user edit a
cell. It shows the value the file stored next to a formula rather than
recalculating it. It is not a formula engine, not collaborative, and not an Excel
replacement: it is what you embed when a commercial SDK costs $1,199 per developer
per year and the free tiers remove the one feature you need.

Two formats, two readers, one grid. `.xlsx` is a zip of XML and `.xls` is a
compound file of binary records, so the parsing is written twice. The model they
both fill is resolved and format-neutral, which is what keeps the second reader
additive instead of a refactor. The legacy reader ships after `.xlsx`, not beside
it.

**The stack.** React 19, TypeScript, Vite, Mantine 9 for chrome, TanStack Virtual
for the grid, Vitest, ESLint. Rejected, one line each:

- Syncfusion: free under $1M revenue, but xlsx conversion needs their .NET or Java
  server library, so the product would need a server.
- SpreadJS: full-fidelity xlsx in the browser, rejected at $999 per developer plus
  $12,499 per year per domain.
- Univer OSS: the closest architecture, rejected because xlsx import and export
  is the paid Server SDK.
- ExcelJS and SheetJS CE: both stale or awkward to install, and neither is ours to
  fix. ADR 0001 explains why writing the reader is cheaper than adopting one.

**What will be created.** A product README, a filled `AGENTS.md`, Project facts,
the first conventions, an ESLint and Vitest setup, a scaffold with its demo
removed, a declared CI block, and ADR 0001 accepted.

**What is deferred.** Everything that renders a cell. Merged cells, number
formats, freeze panes and the `.xlsx` reader are the first feature change. The
legacy `.xls` reader is the second. `.xlsb`, `.ods`, CSV and encrypted workbooks
are out until someone asks. Writing a file is deferred on purpose and separately.

**What is left for you.** The licence (MIT unless you say otherwise), a hosting
decision when there is one, and nothing else. The CI credentials are the
workflow's own token.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: adr/0001-own-the-file-readers.md sha256:d3bf9ba6f973233caaba91ef703b615ba1e1303064d5b298d3d316446f2e62ff
- Artifact: openspec/changes/bootstrap/proposal.md sha256:a515c519386724a9fbfeb52d6aa2a16e20b04673bbd58f3cb750c67ecd30f1f9
- Words: "(none)"
