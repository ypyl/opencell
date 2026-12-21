# Repo facts

Operational facts confirmed in this repository. Not instructions. A fact names
its evidence, and it is removed when the repository contradicts it.

Rules:

- A fact is recorded with the evidence that produced it: what was tried, what
  happened, and the date. One run is enough here. Two confirmations are needed
  before a fact becomes a rule, or moves to Project facts.
- A fact never overrides `AGENTS.md`, a spec, or a gate. If it would, it is a
  decision, not a fact.
- A stable command moves to `AGENTS.md` Project facts and leaves this file.
- Keep this file under about 80 lines. Prune before adding.

## Commands

The opencell GitHub repository at `ypyl/opencell` was created fresh on
2026-12-19, and Actions are enabled on it, so its release workflow runs on
GitHub-hosted runners. Evidence: `gh api repos/ypyl/opencell/actions/permissions`
returned `enabled: true` and `allowed_actions: "all"` on 2026-12-19. The gate
still runs locally through `scripts/verify.sh`; the publish workflow runs lint,
build and tests before publishing.

`opencell@0.1.1` was published once manually with the account security key on
2026-12-19 because npm requires a package to exist before a trusted publisher
can be configured. Evidence: `npm view opencell@0.1.1 version` returned `0.1.1`
on 2026-12-19.

## Environment

The demo app is public at `https://ypyl.github.io/opencell/` from GitHub Pages.
Pages uses GitHub Actions as its source and `.github/workflows/pages.yml`
deploys `dist-demo` on every `master` push with no stored secret. Evidence,
2026-12-19: `gh api repos/ypyl/opencell/pages` returned that `html_url` and
`build_type: "workflow"`.

The local `origin` remote is the NAS bare repository with the full history;
`github` is a release snapshot mirror. On 2026-12-20 GitHub `master` was
rewritten to the single root commit `9268874` with only tag `opencell-v0.1.3`,
while the NAS kept `948f39a` and all four tags. Evidence: `git ls-remote github`
showed only `master` and `opencell-v0.1.3` at `9268874`; `git ls-remote origin`
showed full `master` `948f39a` and tags `v0.1.0` through `v0.1.3`. GitHub still
resolved the old commit `948f39a` by direct SHA on 2026-12-20, pending garbage
collection.

The test corpus lives outside the repository, at the folder named by
`OPENCELL_FIXTURES`, and is never committed: it holds private workbooks. A test
reads the path from the variable and skips when it is unset, so the committed
suite is green on CI where the corpus does not exist. Evidence, 2026-12-13:
`npm test` reports 26 passed and 4 skipped without the variable, and 30 passed
with it.

The corpus contains two byte-identical Excel HTML table exports saved with an
`.xls` extension, a 209 byte `.xlsx` with no sheet, and a Mac-produced workbook
that uses the 1904 date system. Keep all three kinds: each one is a file a
reader meets in the wild. Evidence, 2026-12-15: the two HTML exports open in
`src/html/corpus.test.ts` and in the browser.

A very large workbook holds 4,006,074 cells in a 137 MB worksheet XML part.
Evidence, 2026-12-15: before the streaming reader its open held the browser main
thread for about 53 seconds; after it the workbook opened in about 8 seconds
while a 50 ms heartbeat kept ticking with its largest gap about 0.26 seconds
during decompression. Keep the file out of the default suite; the streaming
path is covered by hand-built workbooks.

Two similarly named workbooks are not twins: one legacy file holds one cell on
a sheet called `Sheet1`, while the modern one holds five sheets and 2,628
cells. A Mac-produced pair matches, with the same three sheet names and the
same cell count in each, in both formats. That is the pair the two readers are
compared on.

The dense look of one private workbook is not a rendering defect. Its sheets
carry a stored row height of about 20 pixels against 11 point text, and it
holds no wrapped cell at all, so there is nothing for the row-growth path to
do. Evidence, 2026-12-13: read the workbook, found zero cells with wrapping on
the first sheet, and measured the cell and canvas text widths in the browser.
An earlier commit message called this a fidelity gap; that was wrong.

No workbook in the `.xlsx` corpus carries conditional formatting: every sheet
part was scanned for `cfRule` on 2026-12-13 and none matched. That path is
proven only by the hand-built workbooks in `src/xlsx/conditional.test.ts`, so a
real-file regression there would go unnoticed until a workbook with rules
arrives in the corpus. The `.xls` files were not scanned, because their rules
live in a different record.

A private sample workbook keeps a picture on its first sheet in the legacy VML
form, not in a drawing part: `xl/worksheets/_rels/sheet1.xml.rels` points at
`vmlDrawing1.vml`, and that file's own rels point at `../media/image1.emf`. The
shape is a signature line. The reader counts it so the sheet can say it
skipped it, but it draws neither the line nor an EMF, which no browser can
decode. Evidence, 2026-12-14: read the VML, found one `v:shape` with an
`o:relid` and a signature line. Drawing it would need an EMF decoder.

A cell that carries a style and no value is how a workbook paints without
writing. Both readers used to drop it, so a painted range with no text in it
did not draw; that is what a grey panel behind a title in one private workbook
is: 88 cells of `xl/worksheets/sheet2.xml` hold a style and no value. Both
readers now keep such a cell in a sparse list of their own, and the panel
draws. Evidence, 2026-12-14: counted the self-closing `c` elements in that
part, compared the sheet against LibreOffice, and fixed it in the change
`styled-empty-cells`. Recorded here because ADR 0003's context guessed the
panel was a shape, and it is not; rewriting an accepted ADR is not allowed, so
the correction lives here.

One private workbook has thirty shapes on one sheet and thirteen on another,
with nothing skipped. ADR 0003 sets the ceiling and ADR 0004 adds `callout2`
to it, because six callouts carry the labels that explain the diagram; every
other preset geometry stays outside and is counted. The corpus has no
arrowhead on any connector, so that path is proven only by
`src/xlsx/shapes.test.ts` and the kitchen-sink workbook.

One private workbook carries thirteen Excel tables in built-in styles. The
file names each style, and most of those tables carry no header `dxf`, so
ADR 0007's supersede of ADR 0005 resolves the sixty built-in Light, Medium and
Dark styles from the workbook's theme accents and tints, drawing one-tone and
two-tone row bands, with the header `dxf` still winning where present.
Evidence, 2026-12-15: compared the styled tables against LibreOffice.

A sheet's tab colour is written on the sheet itself for the modern format,
`sheetPr/tabColor`, and the reader resolves it like every other colour. The
legacy format keeps it in the `BOUNDSHEET` record; no `.xls` file in the corpus
carries one, so that reader does not read it yet and a legacy tab draws
uncoloured. Evidence, 2026-12-15: scanned one private workbook's sheets for
`tabColor` and found rgb tokens on each, and none of the legacy corpus has the
field.

A sheet's protection is `sheetProtection/@sheet="1"` in the modern format; one
private workbook sets it and its tab draws a lock in neutral chrome. The legacy
reader does not read BIFF protection yet; no `.xls` file in the corpus is
protected. Evidence, 2026-12-15: scanned every sheet part of the corpus.

A sheet opens at the zoom its view saves, `sheetView/@zoomScale` in the modern
format. Several private workbooks save a zoom other than 100%. The legacy
reader does not read the `WINDOW2` zoom record yet; no `.xls` file in the
corpus saves a non-default zoom.

Rich text runs inside a cell are read from the shared string table and from
inline strings. The legacy `.xls` reader still joins them: its runs live in a
formatting record it does not walk, and no `.xls` file in the corpus carries
one. Evidence, 2026-12-15: scanned the `.xlsx` corpus for runs.

A sheet hides its gridlines with `sheetView/@showGridLines="0"` in the modern
format; one private workbook does it on two sheets. The legacy reader does not
read the `WINDOW2` flag yet, because no `.xls` file in the corpus hides them.
Evidence, 2026-12-15: scanned the corpus sheet views.

## Generated files

Nothing confirmed yet.
