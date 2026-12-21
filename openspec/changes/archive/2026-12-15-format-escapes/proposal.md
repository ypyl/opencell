# A backslash literal in a number format draws as the character it escapes (L0)

## Why

A format code can write a literal two ways: quoted, `"$"`, or escaped with a backslash, `\$`.
The formatter unwraps the quoted form and leaves the backslash in place, so a currency format
written the second way draws the backslash.

`a private workbook` and `a second private workbook`, Export, format `\$#,##0;\(\$#,##0\);\$#,##0`:

```
AJ2   LibreOffice  $0        ours  \$0
```

This is a defect against the requirement that a number shows the way the file formats it.

## What Changes

- A backslash in a format code escapes the next character, and that character draws as itself.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: `\$#,##0` on 666 draws `$666`, and the bracketed
   negative draws `($666)`.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/number/format.ts` only, one function and its tests.
