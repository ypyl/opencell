# Tasks

## 1. Read the crop

- [x] 1.1 Read `a:srcRect` as four fractions of the source image and carry them on the
  picture. Verified by: `a cropped picture keeps only the part the file asks for`.
- [x] 1.2 Ignore an empty or impossible crop, so the whole image draws. Verified by: the
  existing picture tests, and a crop that covers the whole image.

## 2. Draw it

- [x] 2.1 Frame the picture at its anchor size and scale the image behind it so only the
  kept part shows. Verified by: the grid test that reads the frame and the inner image.
- [x] 2.2 Check the first sheet of the photo workbook in the browser. Verified by: the
  cropped strip of the poster is a strip, not the whole poster.

## 3. Ship

- [x] 3.1 Run `bash scripts/verify.sh`. Verified by: exit 0.
- [ ] 3.2 Archive, commit, push, wait for a green run, merge with `--no-ff`.
