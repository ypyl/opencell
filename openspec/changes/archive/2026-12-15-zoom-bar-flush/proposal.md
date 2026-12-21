# The zoom controls are part of the bottom bar (L1)

## Why

The zoom controls share the bottom strip with the tabs now, but they still draw as a small
rounded box with its own border and background, floating beside the tab scroller with a gap
between them. It reads as a separate widget that happens to sit next to the tabs.

## What Changes

- The box around the zoom controls goes; they take the same height as the tab strip and sit
  flush against it, separated only by a vertical rule between the tabs and the zoom controls.
- No other layout changes: same buttons, same zoom levels.

No requirement moves; this is a restyle whose fit only a person can judge.

## Routing

0. **Does observable behavior change?** No, a restyle of an existing control.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** A test can prove the controls span the bar's full
   height with a left rule and no border of their own.
3. **Does anything outside the change depend on it?** No.

The second answer lifts it above L0, so it is L1 with `skip_specs`: the proposal is the whole
change and the gate is the whole review.

## Approval

- Gate: L1 whole change
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/zoom-bar-flush/proposal.md sha256:242179afa8c19cdb304fb66c3f9d8be3b97604389f3dcbc500d49b161cbbdb6c
- Words: "(none)"
