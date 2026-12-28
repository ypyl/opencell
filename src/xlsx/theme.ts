import type { Rgba } from '../model/style'

export type { Rgba } from '../model/style'

/**
 * The legacy 64 colour palette, in file order. An `.xlsx` may still name one of
 * these by index instead of carrying its own colour.
 */
const INDEXED: Rgba[] = [
  '#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF',
  '#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF',
  '#800000', '#008000', '#000080', '#808000', '#800080', '#008080', '#C0C0C0', '#808080',
  '#9999FF', '#993366', '#FFFFCC', '#CCFFFF', '#660066', '#FF8080', '#0066CC', '#CCCCFF',
  '#000080', '#FF00FF', '#FFFF00', '#00FFFF', '#800080', '#800000', '#008080', '#0000FF',
  '#00CCFF', '#CCFFFF', '#CCFFCC', '#FFFF99', '#99CCFF', '#FF99CC', '#CC99FF', '#FFCC99',
  '#3366FF', '#33CCCC', '#99CC00', '#FFCC00', '#FF9900', '#FF6600', '#666699', '#969696',
  '#003366', '#339966', '#003300', '#333300', '#993300', '#993366', '#333399', '#333333',
]

/**
 * The theme colour scheme in the order a cell's `theme` attribute indexes it:
 * dark 1, light 1, dark 2, light 2, then six accents, then the two links.
 */
export type ThemeScheme = Rgba[]

export const DEFAULT_THEME: ThemeScheme = [
  '#000000', '#FFFFFF', '#44546A', '#E7E6E6',
  '#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47',
  '#0563C1', '#954F72',
]

export type ColorSpec = {
  rgb?: string
  theme?: string
  indexed?: string
  tint?: string
}

/**
 * A workbook numbers its theme colours from the background, while the theme part lists
 * them from the darkest ink. The first four are therefore crossed: 0 is background 1,
 * which the palette holds at 1, and 1 is text 1, which it holds at 0. The accents line
 * up in both, so 4 and above are left alone.
 */
const THEME_ORDER = [1, 0, 3, 2, 4, 5, 6, 7, 8, 9, 10, 11]

/**
 * Resolve one colour the way the file states it: eight hex digits, a theme index
 * with an optional tint, or an index into the legacy palette. Anything that does
 * not resolve returns null, and the caller uses its default: a colour must never
 * stop a workbook from opening.
 */
export type IndexedPalette = (Rgba | undefined)[]

export function resolveColor(
  spec: ColorSpec | undefined,
  theme: ThemeScheme,
  indexed?: IndexedPalette | null,
): Rgba | null {
  if (!spec) return null

  let base: Rgba | null = null

  if (spec.rgb) {
    base = fromHex(spec.rgb)
  } else if (spec.theme !== undefined) {
    // The palette is read into colours already, and only a palette written by hand
    // would still be hex, so both spellings are accepted here.
    base = asColor(theme[THEME_ORDER[Number(spec.theme)] ?? Number(spec.theme)])
  } else if (spec.indexed !== undefined) {
    const index = Number(spec.indexed)
    base = indexed?.[index] ?? fromHex(INDEXED[index] ?? '')
  }

  if (!base) return null

  const tint = spec.tint === undefined ? 0 : Number(spec.tint)
  if (!Number.isFinite(tint) || tint === 0) return base

  return tintColor(base, tint)
}

/** A palette entry, which this reader holds as a colour and a hand-written one as hex. */
function asColor(entry: string | undefined): Rgba | null {
  if (!entry) return null
  return entry.startsWith('rgb') ? (entry as Rgba) : fromHex(entry)
}

function fromHex(hex: string): Rgba | null {
  const value = hex.trim().replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(value) && !/^[0-9a-fA-F]{8}$/.test(value)) return null

  if (value.length === 6) {
    return rgb(
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
    )
  }

  const alpha = parseInt(value.slice(0, 2), 16) / 255
  const red = parseInt(value.slice(2, 4), 16)
  const green = parseInt(value.slice(4, 6), 16)
  const blue = parseInt(value.slice(6, 8), 16)
  return alpha === 1 ? rgb(red, green, blue) : `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

/** A positive tint moves luminance toward white, a negative one toward black. */
export function tintColor(color: Rgba, tint: number): Rgba {
  const [red, green, blue] = parse(color)
  const [hue, lightness, saturation] = toHls(red, green, blue)

  const shaded = tint < 0 ? lightness * (1 + tint) : lightness * (1 - tint) + tint
  const [r, g, b] = toRgb(hue, clamp(shaded), saturation)
  return rgb(r, g, b)
}

function rgb(red: number, green: number, blue: number): Rgba {
  return `rgb(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)})`
}

function parse(color: Rgba): [number, number, number] {
  const match = /^rgba?\(([^)]+)\)$/.exec(color)
  if (match) {
    const [r, g, b] = match[1].split(',').map(Number)
    return [r, g, b]
  }

  const hex = color.replace('#', '')
  if (hex.length === 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ]
  }
  return [0, 0, 0]
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function toHls(r: number, g: number, b: number): [number, number, number] {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2

  if (max === min) return [0, lightness, 0]

  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)

  let hue: number
  if (max === red) hue = ((green - blue) / delta + (green < blue ? 6 : 0)) / 6
  else if (max === green) hue = ((blue - red) / delta + 2) / 6
  else hue = ((red - green) / delta + 4) / 6

  return [hue, lightness, saturation]
}

function toRgb(hue: number, lightness: number, saturation: number): [number, number, number] {
  if (saturation === 0) {
    const value = lightness * 255
    return [value, value, value]
  }

  const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation
  const p = 2 * lightness - q

  return [
    hueToRgb(p, q, hue + 1 / 3) * 255,
    hueToRgb(p, q, hue) * 255,
    hueToRgb(p, q, hue - 1 / 3) * 255,
  ]
}

function hueToRgb(p: number, q: number, t: number): number {
  let value = t
  if (value < 0) value += 1
  if (value > 1) value -= 1
  if (value < 1 / 6) return p + (q - p) * 6 * value
  if (value < 1 / 2) return q
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6
  return p
}

/**
 * The workbook's custom `<colors><indexedColors>` palette from styles.xml, or
 * null when the file does not override the legacy palette. Spreadsheet files
 * write these eight-digit entries with a zero alpha byte that does not mean
 * transparency, so the low six digits are the colour.
 */
export function readIndexedPalette(document: Document | null): IndexedPalette | null {
  if (!document) return null
  const colors = [...document.getElementsByTagName('*')].find((node) => node.localName === 'colors')
  const list = colors
    ? [...colors.children].find((node) => node.localName === 'indexedColors')
    : undefined
  if (!list) return null
  const entries = [...list.children].filter((node) => node.localName === 'rgbColor')
  if (entries.length === 0) return null

  return entries.map((entry) => {
    const value = entry.getAttribute('rgb')?.trim().replace('#', '')
    if (!value) return undefined
    const hex = value.length === 8 ? value.slice(2) : value
    return fromHex(hex) ?? undefined
  })
}

/**
 * The colour scheme from `theme1.xml`, in the order a cell's `theme` attribute
 * indexes it. Returns null when the part is missing or does not carry a scheme,
 * and the caller falls back to the Office default.
 */
export function readThemeColors(document: Document | null): ThemeScheme | null {
  if (!document) return null

  const scheme = [...document.getElementsByTagName('*')].find(
    (node) => node.localName === 'clrScheme',
  )
  if (!scheme) return null

  const colors: Rgba[] = []
  for (const slot of scheme.children) {
    const color = [...slot.getElementsByTagName('*')].find(
      (node) => node.localName === 'srgbClr' || node.localName === 'sysClr',
    )
    const hex =
      color?.localName === 'sysClr'
        ? (color.getAttribute('lastClr') ?? color.getAttribute('val'))
        : color?.getAttribute('val')
    colors.push((hex && fromHex(hex)) || DEFAULT_THEME[colors.length] || '#000000')
  }

  return colors.length >= 12 ? colors.slice(0, 12) : null
}

/** The palette a legacy file references by index, already resolved to rgb. */
export function defaultPalette(): string[] {
  return INDEXED.map((hex) => fromHex(hex) ?? 'rgb(0, 0, 0)')
}


/** The major and minor font families the theme part names, or null when absent. */
export type ThemeFonts = { major: string | null; minor: string | null }

export function readThemeFonts(document: Document | null): ThemeFonts | null {
  if (!document) return null
  const fontScheme = [...document.getElementsByTagName('*')].find((node) => node.localName === 'fontScheme')
  if (!fontScheme) return null
  const familyOf = (name: string): string | null => {
    const slot = [...fontScheme.children].find((node) => node.localName === name)
    if (!slot) return null
    const tag = [...slot.getElementsByTagName('*')].find((node) => node.localName === 'latin' || node.localName === 'ea')
    return tag?.getAttribute('typeface') || null
  }
  return { major: familyOf('majorFont'), minor: familyOf('minorFont') }
}
