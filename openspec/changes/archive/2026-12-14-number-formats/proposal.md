# A number shows the way its own section says (L1)

## Why

The Text sheet of `a private sample workbook` holds four numbers with four different formats, and
three of them draw differently here than in LibreOffice or Excel:

```
value      format                     LibreOffice   this product
-324324    #,##0.00;(#,##0.00)        (324,324.00)  -(324,324.00)
234        0.00E+00                   2.34E+02      234.0000
2000       _("$"* #,##0.00_)          $ 2,000.00    $2,000.00
```

Each has a different cause:

- **The sign.** A format with sections chooses the section for a negative number, and that
  section says how the sign is written, here with brackets. The formatter applies the
  section and then prepends a minus of its own, so the number is a character wider and
  every right-aligned value in the column shifts by that character.
- **Scientific notation** is on the list of things this formatter does not support. It reads
  `0.00E+00` as digits followed by literal text and shows `234.0000`.
- **Accounting padding**, `_(` and `*`, is skipped instead of becoming the space it stands
  for, so the currency symbol sits against the number.

## What Changes

- A negative number whose format has a section of its own draws that section as written, with
  no minus added on top.
- A format asking for scientific notation draws the mantissa and the exponent.
- `_(` and `*` draw as a space rather than nothing.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the requirement that a number shows the way the file formats it gains
  scientific notation and two scenarios.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement wording change and two
  scenarios at archive.
- `src/number/format.ts` and its tests.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: three strings change, and one of them was in
   the spec's list of what a number shows only by omission.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: three format codes and three values, asserted.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Fractions, which the formatter already refuses rather than drawing wrong.
- Conditional format sections, which it also refuses.
- The `*` padding filling a whole cell width, which a text renderer cannot express; one
  space stands in.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: openspec/changes/number-formats/specs/workbook-viewing/spec.md sha256:8920ec4fa040baef55a43b57fe19e475fd6c9952743a057051c1b287b6cb8586
- Artifact: openspec/changes/number-formats/proposal.md sha256:3500ac46577b9975e8cdbf838c3968d68081e65e58171eb32ac133cf592f8d8b
- Words: "(none)"
