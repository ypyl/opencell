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

/**
 * One resolved appearance. Every field is a value the grid can draw: an rgba
 * string, a pixel size, a boolean. Nothing here indexes a format-specific table,
 * which is what lets a second reader fill the same shape.
 */
export type ResolvedStyle = {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  size: number
  /** The family the file names, or null for the interface font. */
  family: string | null
  color: Rgba
  fill: Rgba | null
  align: 'left' | 'center' | 'right' | null
  valign: 'top' | 'middle' | 'bottom' | null
  /** The angle the file turns the text through: positive is counter-clockwise. */
  rotation: number
  wrap: boolean
  numFmt: string
  border: { top?: BorderSide; right?: BorderSide; bottom?: BorderSide; left?: BorderSide }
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
