# A linked cell becomes a link (L1)

## Why

A cell can carry a URL: a ticket, a document, a mailto. The reader draws the text and
loses the link, so a workbook that is a directory of references becomes a list of
words. The threat model from the first change named the other half of this: a cell
can carry `javascript:` or `data:`, and a reader that turns any stored string into a
clickable link hands an attacker the page.

## What Changes

- A cell the file marks as a link draws as a link.
- Only `http`, `https` and `mailto` targets become clickable. Any other scheme draws
  as plain text, so the cell keeps its value and loses only the click.
- The link opens in a new tab, with no opener and no referrer.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a cell it draws may now be a link.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains two requirements and three
  scenarios at archive.
- The model gains an optional resolved link on a cell.
- The modern reader resolves the sheet's hyperlink relationships; the grid renders an
  anchor when a link is present.
- `CHANGELOG.md` gains an entry.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. A cell becomes clickable.
1. **Can it be undone easily?** Yes. One commit returns the cell to text.
2. **Can a machine prove it correct?** Yes. A hand-built workbook with three links
   asserts an anchor for two of them and plain text for the third.
3. **Does anything outside the change depend on it?** No. The allowed schemes are a
   security control, and the threat model for this change records the decision.

## Out of scope

- Legacy `.xls` hyperlinks, whose `HLINK` record is a different encoding.
- Internal links that point at another cell or sheet. They draw as text; jumping the
  selection is a different behaviour with different rules.
- Following a link on the second click, as Excel does. One click follows, and the
  cost is that selecting a linked cell needs the keyboard or a different cell first.
- Link tooltips, visited state, and the link's own font, which the file may set
  independently of the text.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/hyperlinks/specs/workbook-viewing/spec.md sha256:d56f779cc1371053678b1381651512cdd4f52a79ff22a8529a9d06b0996b10c1
- Artifact: openspec/changes/hyperlinks/proposal.md sha256:14e37cd9502fe3227da82cc69538a1054cb11254499f96ed2011ef7d0c903091
- Words: "(none)"