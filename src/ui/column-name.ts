/** 1 is A, 27 is AA, 16384 is XFD. */
export function columnName(column: number): string {
  let name = ''
  let remaining = column
  while (remaining > 0) {
    const letter = (remaining - 1) % 26
    name = String.fromCharCode(65 + letter) + name
    remaining = Math.floor((remaining - 1) / 26)
  }
  return name
}
