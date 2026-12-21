# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

## 1. The sign

- [x] 1.1 Add a minus only when the format gives the negative no section of its own.
  Verified by: `shows a negative the way its own section writes it`.

## 2. Scientific notation

- [x] 2.1 Read a mantissa and an exponent pattern and draw the number that way.
  Verified by: `shows a number in scientific notation`.

## 3. Padding

- [x] 3.1 Draw `_(` and `*` as a space. Verified by: the currency value of the corpus
  drawing as `$ 2,000.00`.

## 4. Prove it on the file

- [x] 4.1 Compare rows 7 to 9 of the Text sheet against LibreOffice. Verified by: the four
  values matching its screenshot.

## 5. Ship

- [x] 5.1 Add a `CHANGELOG.md` line. Verified by: it says what a reader now sees.
- [x] 5.2 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 5.3 Archive, commit, push, wait for a green run, merge with `--no-ff`.
