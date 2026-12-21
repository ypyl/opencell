# Shared strings yield and stop on abort (L0)

## Why

The shared-string table is read with `DOMParser` and then mapped to runs in one task. It
never yields and never checks the read signal, so a workbook with a large shared-string part
holds the page and cannot be cancelled while that part is processed. A single cell is also
scanned and decoded in one task; yields only happen between cells.

This is a defect against **Opening a workbook keeps the page responsive**: a workbook within
the limits shall open without freezing the page, and choosing another workbook shall cancel
the older read.

## What Changes

- Yield after reading a large shared-strings part, check the signal, and map its items in
  chunks that yield and check the signal.
- Record the remaining limit (one cell is still decoded in one task, and the DOM parse of the
  shared-strings part is one task) as `shortcut:` markers.
- Add tests that a large shared-strings part yields and stops when its signal aborts.

## Routing

0. **Does observable behavior change?** It restores the responsiveness and cancellation the
   existing requirement promises while a shared-string part is read.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests schedule a heartbeat and abort a
   workbook with a large shared-strings part while it is read.
3. **Does anything outside the change depend on it?** No.
