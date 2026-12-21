# Warn when a workbook carries external links (L1)

## Why

Workbooks such as `Draft Config Handbook Attributes (Yauhen Pyl).xlsx` and
`test_excel.xlsx` carry external link references. OpenCell shows the cached
values the file stored, but says nothing about them; LibreOffice and Excel warn
that automatic external-link updates are disabled. Without a notice a user can
mistake cached data for refreshed data.

## What Changes

- The workbook model records that a file carries external references.
- The viewer shows a notice on every sheet of such a workbook saying that
  external links are not updated and the shown values are the cached ones.
- Workbooks without external references show no notice. OpenCell still does not
  fetch or recalculate external links.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: adds the requirement that a workbook with external links
  tells the user those links are not updated.

## Impact

- `src/model/types.ts`, `src/xlsx/read.ts`, `src/ui/ViewerBody.tsx`.
- New tests in `src/xlsx/read.test.ts` and `src/ui/ExternalLinks.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change and no new
  dependency; no network request.

## Routing

0. **Does observable behavior change?** Yes: a workbook carrying external links
   now shows a notice that its linked values are not updated.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: tests open workbooks with and
   without external references and assert the notice is present on every sheet
   only for the former.
3. **Does anything outside the change depend on it?** No public API or external
   system; the viewer's existing no-network promise stays intact.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/external-link-notice/specs/workbook-viewing/spec.md sha256:643f2e99273e48b949d3da63d447d85a78fc6e2dd9eaf6e54c14e39111dc7e21
- Artifact: openspec/changes/external-link-notice/proposal.md sha256:c120a6f754780a80bb5ffdb630b3b0f30afc9ece9a7775f3b9db04e5a522566c
- Words: "(none)"
