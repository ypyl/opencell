# Limit HTML table export size (L0)

## Why

The HTML export reader parses the whole document with a single `DOMParser`
call, as its documented shortcut says. At the general 64 MB file limit that
parse can block the main thread for a long time. This is a follow-up child of
the `security-limits` goal until a streaming table scanner replaces the parser.

## What Changes

- Add `LIMITS.htmlFileBytes` (8 MB) and refuse larger HTML exports with a
  named HTML file size limit before decoding and parsing the document.
- Make the HTML format sniff decode only a prefix before deciding to parse a
  full document, so large non-HTML files and oversized HTML are rejected
  without decoding the whole file.
- Add a regression test for an HTML export over the limit.

## Routing

0. **Does observable behavior change?** No requirement moves. The durable
   requirement "A file beyond the limits is refused, never shown in part"
   already covers a documented limit; ordinary HTML exports under 8 MB read as
   before.
1. **Can it be undone easily?** Yes, one commit restores the 64 MB cap.
2. **Can a machine prove it correct?** Yes, the HTML test asserts the refusal
   and existing HTML tests cover the normal path; `bash scripts/verify.sh`
   runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes beyond the documented HTML size limit.
