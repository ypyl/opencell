/** The font a workbook counts its column widths in. */
export type FontSpec = { family: string | null; size: number }

/**
 * The advance of `0` in each family, as a fraction of the font size.
 *
 * A column's width in a workbook is a count of the digit zero of the default font,
 * so these are the numbers the file's count means. Eleven point Calibri gives
 * seven pixels, which is where the flat seven this product used to assume came
 * from, and why a Verdana workbook drew every column too narrow.
 */
const ZERO_EM: Record<string, number> = {
  calibri: 0.507,
  arial: 0.556,
  helvetica: 0.556,
  verdana: 0.636,
  tahoma: 0.546,
  'segoe ui': 0.5,
  'times new roman': 0.5,
  georgia: 0.5,
  'courier new': 0.6,
}

/**
 * Pixels for one character of a column width in this font. A file that names no
 * default font keeps the eleven point Calibri metric, which is seven.
 */
export function digitWidth(font: FontSpec | null | undefined): number {
  const family = font?.family?.trim().toLowerCase() ?? ''
  const em = ZERO_EM[family] ?? ZERO_EM.calibri
  const size = font?.size && font.size > 0 ? font.size : 11
  return Math.max(1, Math.round((em * size * 4) / 3))
}

/** A column width as the file stores it, in characters, drawn in pixels. */
export function columnWidthPixels(chars: number, font: FontSpec | null | undefined): number {
  return Math.max(20, Math.round(chars * digitWidth(font) + 5))
}
