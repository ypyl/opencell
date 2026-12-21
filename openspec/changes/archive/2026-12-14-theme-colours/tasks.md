# Tasks

## 1. Resolve both forms

- [x] 1.1 Accept a palette entry that is already a colour as well as one in hex. Verified
  by: `resolves a theme colour` in `src/xlsx/theme.test.ts`.
- [x] 1.2 Keep the tint applied on top. Verified by: the same test with a tint, and the
  Text sheet of the corpus drawing its pale red panel.

## 2. Ship

- [x] 2.1 Compare the Text sheet against LibreOffice. Verified by: the panel behind "cell
  with note" is there.
- [x] 2.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 2.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
