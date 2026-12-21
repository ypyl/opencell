# Threat model

Bootstrap adds a scaffold and a decision. The parser it decides on does not exist
yet, so this page records the threats the first parser change must answer, and the
risks accepted until then.

## Assets

- The contents of a user's workbook: business and possibly financial data.
- The user's attention and the tab's availability.
- The repository and the build: they ship to other people's apps.

## Entry points and trust boundaries

- A file the user chooses or drops. Untrusted: the workbook comes from email,
  a download, a colleague.
- A paste from the clipboard into a cell. Untrusted.
- A hyperlink stored in a cell. Untrusted, and rendered as something clickable.
- No network call, no server, no store, no external service. The product holds no
  credential.

Two boundaries: the file crossing into the parser, and a cell value crossing into
the DOM.

## Threats

| # | Threat | Path | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| 1 | Decompression bomb: a small file expands to gigabytes | chosen file to zip reader | Medium | High | Cap uncompressed size per entry and in total, and cap the entry count. Abort and report, never allocate first |
| 2 | Oversized sheet exhausts memory or freezes the tab | file to model | Medium | Medium | Cap sheet, row and column counts. Parse per sheet, not the whole workbook at once |
| 3 | XML entity expansion | sheet part to `DOMParser` | Low | High | Refuse a part whose XML carries a `DOCTYPE`. Cap the byte size before parsing |
| 4 | Stored XSS: a cell value rendered as markup | cell to DOM | Low | High | Cell text is a text node. No `dangerouslySetInnerHTML` anywhere in the renderer, and a test asserts it |
| 5 | Hyperlink scheme abuse: a cell carries `javascript:` | cell to anchor | Medium | High | Allow `http:`, `https:` and `mailto:` only, and render anything else as text |
| 6 | Zip entry name traversal, `../../etc` | chosen file to zip reader | Low | Low | Entry names are map keys. Nothing is written to a filesystem, so a traversal name matches nothing and is skipped |
| 7 | Supply chain in a UI dependency | install and build | Low | Medium | Three runtime packages, lockfile committed, `npm ci` in CI, Dependabot watches the bumps |
| 8 | A slow parse looks like a hang | file to parser to UI | Medium | Low | Show progress and keep the parser pure, so moving it into a worker is a call-site change |
| 9 | A FAT or sector chain loops, so the legacy reader never terminates | chosen file to compound-file reader | Medium | Medium | Track visited sectors and cap the chain length. Abort with an error instead of spinning |
| 10 | A sector count or stream size far beyond a real workbook | chosen file to compound-file reader | Medium | Medium | Cap the sector count and the stream size before following a chain |
| 11 | A BIFF record declares a length past the end of its stream | chosen file to legacy reader | Medium | Medium | Every read is bounds-checked. A record that overruns ends that parse, not the tab |
| 12 | An encrypted workbook reported as a corrupt one | chosen file to either reader | Medium | Low | Check the OLE2 signature first and say "encrypted, not supported". Both formats arrive in that container when they are encrypted |

No threat here needs a model in the flow, so prompt injection does not apply.

## Accepted risks

| Risk | Why accepted | Who accepted | Revisit when |
|---|---|---|---|
| Parsing runs on the main thread in the first version, so a pathological file can block the tab | The first corpus is small files, and a worker costs a protocol before there is a parser to move into it | ypyl | A fixture takes longer than 2 seconds, or a file above the row cap arrives |
| No sandbox between the parser and the app | The parser is first-party code with no network access, and a sandbox would cost more than it saves at this size | ypyl | A third-party file-format plugin is ever loaded |
| Write-back is out of scope, so a workbook is never damaged by this product | Not writing is the safest possible answer to a lossy round trip | ypyl | A save feature is proposed, which becomes L3 with a round-trip audit |
