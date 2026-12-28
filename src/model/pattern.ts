import type { CellGradient, FillPattern, PatternKind, Rgba } from './style'

/** A cell or differential fill: its solid/background colour plus an optional pattern tile. */
export type ResolvedFill = {
  fill: Rgba | null
  fillPattern?: FillPattern
  fillGradient?: CellGradient
}

/** A named pattern, or the two states that are not a repeating tile. */
export type PatternSpec = PatternKind | 'none' | 'solid' | 'unknown'

/** Turns a pattern spec into the shared fill fields with the forgiving colour fallbacks. */
export function resolvePatternFill(
  spec: PatternSpec,
  foreground: Rgba | null,
  background: Rgba | null,
): ResolvedFill | null {
  if (spec === 'none') return null
  if (spec === 'solid') return foreground ? { fill: foreground } : null
  const resolvedForeground = foreground ?? 'rgb(192, 192, 192)'
  if (spec === 'unknown') return { fill: resolvedForeground }
  return {
    fill: background,
    fillPattern: { kind: spec, foreground: resolvedForeground, background },
  }
}

const XML_PATTERNS = new Set<PatternKind>([
  'lightGray',
  'mediumGray',
  'darkGray',
  'gray125',
  'gray0625',
  'lightHorizontal',
  'darkHorizontal',
  'lightVertical',
  'darkVertical',
  'lightDown',
  'darkDown',
  'lightUp',
  'darkUp',
  'lightGrid',
  'darkGrid',
  'lightTrellis',
  'darkTrellis',
])

/** A modern cell pattern name, or null when the file names a pattern we do not draw. */
export function patternFromXmlType(type: string): PatternKind | null {
  return XML_PATTERNS.has(type as PatternKind) ? (type as PatternKind) : null
}

/**
 * DrawingML shape preset names mapped to the closest cell pattern tile. The
 * viewer shares one small tile set for cells and shapes.
 */
const DRAWING_PATTERNS: Record<string, PatternKind> = {
  pct5: 'gray0625',
  pct10: 'gray125',
  pct20: 'lightGray',
  pct25: 'lightGray',
  pct30: 'lightGray',
  pct40: 'mediumGray',
  pct50: 'mediumGray',
  pct60: 'darkGray',
  pct70: 'darkGray',
  pct75: 'darkGray',
  pct80: 'darkGray',
  pct90: 'darkGray',
  horz: 'lightHorizontal',
  ltHorz: 'lightHorizontal',
  narHorz: 'lightHorizontal',
  dkHorz: 'darkHorizontal',
  dashHorz: 'darkHorizontal',
  vert: 'lightVertical',
  ltVert: 'lightVertical',
  narVert: 'lightVertical',
  dkVert: 'darkVertical',
  dashVert: 'darkVertical',
  dnDiag: 'lightDown',
  ltDnDiag: 'lightDown',
  wdDnDiag: 'darkDown',
  dkDnDiag: 'darkDown',
  dashDnDiag: 'darkDown',
  upDiag: 'lightUp',
  ltUpDiag: 'lightUp',
  wdUpDiag: 'darkUp',
  dkUpDiag: 'darkUp',
  dashUpDiag: 'darkUp',
  cross: 'lightGrid',
  smGrid: 'lightGrid',
  openDmnd: 'lightGrid',
  lgGrid: 'darkGrid',
  dotGrid: 'darkGrid',
  solidDmnd: 'darkGrid',
  diagCross: 'lightTrellis',
  smCheck: 'lightTrellis',
  lgCheck: 'lightTrellis',
  weave: 'lightTrellis',
  trellis: 'lightTrellis',
  zigZag: 'lightTrellis',
  dotDmnd: 'lightGray',
  horzBrick: 'lightHorizontal',
  diagBrick: 'lightDown',
  plaid: 'lightGrid',
  shingle: 'lightDown',
  wave: 'lightHorizontal',
  divot: 'lightDown',
  sphere: 'darkGray',
}

export function patternFromDrawingName(name: string): PatternKind | null {
  return DRAWING_PATTERNS[name] ?? null
}

/** The BIFF fill pattern codes, in the order the format numbers them. */
const BINARY_PATTERNS: Record<number, PatternKind> = {
  2: 'mediumGray',
  3: 'darkGray',
  4: 'lightGray',
  5: 'darkHorizontal',
  6: 'darkVertical',
  7: 'darkDown',
  8: 'darkUp',
  9: 'darkGrid',
  10: 'darkTrellis',
  11: 'lightHorizontal',
  12: 'lightVertical',
  13: 'lightDown',
  14: 'lightUp',
  15: 'lightGrid',
  16: 'lightTrellis',
  17: 'gray125',
  18: 'gray0625',
}

/** A binary fill pattern code, or null for empty, solid and gradient fills. */
export function patternFromCode(code: number): PatternKind | null {
  return BINARY_PATTERNS[code] ?? null
}

/** Resolves a BIFF fill pattern code with the same fallbacks as the modern reader. */
export function resolveBinaryPatternFill(
  code: number,
  foreground: Rgba | null,
  background: Rgba | null,
): ResolvedFill | null {
  if (code === 0 || code === 0x28) return null
  if (code === 1) return resolvePatternFill('solid', foreground, background)
  const kind = patternFromCode(code)
  return resolvePatternFill(kind ?? 'unknown', foreground, background)
}
