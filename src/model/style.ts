/** A colour the model can draw: always an `rgb(...)` or `rgba(...)` string. */
export type Rgba = string

export const DEFAULT_COLOR: Rgba = 'rgb(0, 0, 0)'

/** A CSS font stack for the family a file names, or null for the interface font. */
export function fontStack(family: string | null | undefined): string | null {
  const clean = family?.trim().replace(/^["']|["']$/g, '')
  return clean ? `"${clean}", sans-serif` : null
}

/** One wrapped line's height in pixels, matching the grid's rendered line box. */
export function lineHeightFor(size: number): number {
  return Math.max(1, Math.round(size * 1.35))
}

export type BorderSide = { color: Rgba; width: number; dash?: 'dashed' | 'dotted' | 'double' }

export type UnderlineStyle = 'single' | 'double' | 'singleAccounting' | 'doubleAccounting'

export type VerticalAlign = 'top' | 'middle' | 'bottom' | 'justify' | 'distributed'
export type HorizontalAlign = 'left' | 'center' | 'right' | 'justify' | 'distributed' | 'fill' | 'centerContinuous'

export type GradientStop = { position: number; color: Rgba }
export type CellGradient = { kind: 'linear' | 'path'; degree?: number; stops: GradientStop[] }

/** The non-solid fill pattern kinds the viewer can draw. */
export type PatternKind =
  | 'lightGray'
  | 'mediumGray'
  | 'darkGray'
  | 'gray125'
  | 'gray0625'
  | 'lightHorizontal'
  | 'darkHorizontal'
  | 'lightVertical'
  | 'darkVertical'
  | 'lightDown'
  | 'darkDown'
  | 'lightUp'
  | 'darkUp'
  | 'lightGrid'
  | 'darkGrid'
  | 'lightTrellis'
  | 'darkTrellis'
  | 'bitmap'

/** A one-bit tile carried by a file: one row string per row, `1` foreground and `0` background. */
export type PatternBitmap = {
  width: number
  height: number
  rows: string[]
}

/** A repeating fill tile with its foreground and optional background colour. */
export type FillPattern = {
  kind: PatternKind
  foreground: Rgba
  background: Rgba | null
  /** An explicit tile carried by the file, drawn instead of the named kind. */
  bitmap?: PatternBitmap
}

/**
 * One resolved appearance. Every field is a value the grid can draw: an rgba
 * string, a pixel size, a boolean. Nothing here indexes a format-specific table,
 * which is what lets a second reader fill the same shape.
 */
export type ResolvedStyle = {
  bold: boolean
  italic: boolean
  underline: boolean
  underlineStyle?: UnderlineStyle
  strike: boolean
  size: number
  /** The family the file names, or null for the interface font. */
  family: string | null
  color: Rgba
  fill: Rgba | null
  /** A repeating pattern tile over the fill background, when the file names one. */
  fillPattern?: FillPattern
  align: HorizontalAlign | null
  valign: VerticalAlign | null
  /** Steps of character width the text is shifted away from its aligned edge. */
  indent?: number
  /** Scale overflowing text down until it fits its column. */
  shrink?: boolean
  /** The angle the file turns the text through: positive is counter-clockwise; 255 is stacked text. */
  rotation: number
  wrap: boolean
  /** A gradient fill over the cell, when the file names one. */
  fillGradient?: CellGradient | null
  numFmt: string
  border: { top?: BorderSide; right?: BorderSide; bottom?: BorderSide; left?: BorderSide; diagonalUp?: BorderSide; diagonalDown?: BorderSide }
}

export const DEFAULT_STYLE: ResolvedStyle = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  size: 11,
  family: null,
  color: DEFAULT_COLOR,
  fill: null,
  align: null,
  valign: null,
  rotation: 0,
  wrap: false,
  numFmt: '',
  border: {},
}
