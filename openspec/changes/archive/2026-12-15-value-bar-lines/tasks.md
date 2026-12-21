# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Draw the value bar as a one-line scroll box with the value as pre text, plus an
  expand control. Verified by: `keeps a multi-line value one line tall by default` and
  `expands the value bar to show several lines`.
- [x] 1.2 Handle ArrowUp and ArrowDown in the bar by moving its scroll offset a line when
  collapsed. Verified by: `scrolls a multi-line value with the arrow keys`.
- [x] 1.3 Keep the existing behaviour: the name, the whole value, following the selection,
  and the value of an edit in progress. Verified by: the three existing scenarios of the
  requirement passing unchanged.
- [x] 1.4 Run `bash scripts/verify.sh`, add a `CHANGELOG.md` line, archive, commit, push,
  wait for green, merge.
