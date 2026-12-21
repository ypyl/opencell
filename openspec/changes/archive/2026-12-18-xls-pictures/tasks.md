# Tasks

## 1. Parse legacy drawing data

- [x] 1.1 Collect global `MSODRAWINGGROUP`/`CONTINUE` records and decode Escher BLIPs from the `BStoreContainer` into image formats/data URLs.
- [x] 1.2 Collect sheet `MSODRAWING`/`CONTINUE` records, read picture shape `pib` properties and `OfficeArtClientAnchor` records, and place them as `SheetImage` anchors.
- [x] 1.3 Keep the existing picture count and byte limits while reading legacy pictures.

## 2. Verification and integration

- [x] 2.1 Add a synthetic legacy workbook test with an anchored PNG picture and an unsupported picture format.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.
