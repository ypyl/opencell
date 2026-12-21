# 0002. Write a new copy, never the original

- Status: Accepted
- Date: 2026-12-13

## Context

ADR 0001 put writing out of scope for one reason: a wrong write destroys formatting
silently, and no test catches it unless someone thought to look. That reason has not
gone away. What has changed is that the product now edits cells, and an editor that
cannot keep an edit is a demo.

A browser cannot overwrite the file a user opened. It can produce a download, and it
can ask for write access to a location through the File System Access API, which is
Chromium-only and is still a write.

Two facts decide the shape:

- A workbook is a zip of dozens of parts, most of which this product never reads:
  themes, charts, drawings, VBA, print settings, custom XML.
- The parts it does read are read into a model, and the model cannot be turned back
  into those parts faithfully. Rebuilding a workbook from the model would drop
  everything the model does not hold.

## Decision

We will write a **new copy** and never the original. The writer opens the file the user
opened, replaces only the entries whose cells changed, and copies every other entry
byte for byte. A cell this product cannot rewrite safely keeps its old value and the
edit is reported rather than applied. Nothing is re-encoded: charts, pictures, VBA and
every part the product never parsed travel through untouched.

The original file is not touched, because the browser has no way to touch it. The
download is the user's own file, chosen by them.

## Consequences

A bug in the writer produces a bad download, not lost data, which is the whole reason
for this shape.

An edit to a cell that holds a shared string or a formula is where the risk lives, so
those cells are rewritten conservatively: a value goes in as an inline string or a
number, and a formula cell is already read-only.

What the product knows about a file and what it writes can drift. A file with a feature
we do not model keeps that feature, but nothing here can prove the result opens in
Excel the way the original did. That is a testing obligation, not a guarantee, and it
is why the writer is verified against a copy of the corpus rather than by assertion.

There is no in-place save, so a user picks a location every time. No autosave, no
version history, no "the file is now this".

## Alternatives

- **Overwrite in place** through the File System Access API: rejected, because the
  failure mode is the user's only copy.
- **Rebuild the workbook from the model**: rejected, it drops every part the model does
  not hold, which is most of them.
- **A server-side conversion service**: rejected, it contradicts the product's promise
  that a workbook never leaves the tab.
- **Never save**: rejected, it leaves the editor without a purpose.
- **Write `.csv` instead of `.xlsx`**: rejected, it is a different product and loses
  everything a spreadsheet is.
