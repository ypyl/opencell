import { LIMITS, overLimit } from '../limits'
import { patternFromDrawingName } from '../model/pattern'
import type { FillPattern } from '../model/style'
import type { ShapeText } from '../model/types'
import type { Zip } from '../zip/zip'
import {
  corner,
  elements,
  parse,
  parseVml,
  readText,
  relationshipsOf,
  EMU_PER_PIXEL,
  type Corner,
} from './drawing'
import { PATH_PRESETS } from './preset-geometry'
import { resolveColor, tintColor, type ThemeScheme } from './theme'

/**
 * The shapes a sheet draws: what the anchor gives them, what their properties say
 * they look like, and the text they carry. ADR 0003 holds the ceiling. A shape
 * outside it does not reach the list; the sheet counts it instead.
 */

export type ShapeAnchor = {
  fromRow: number
  fromColumn: number
  fromRowOffset: number
  fromColumnOffset: number
  toRow: number
  toColumn: number
  toRowOffset: number
  toColumnOffset: number
  kind: 'rectangle' | 'ellipse' | 'line' | 'path'
  /** A common preset resolved to a path when the shape is placed. */
  preset?: { name: string; adjustments: Record<string, number> }
  round: number
  fill: string | null
  fillPattern?: FillPattern
  gradient: { from: string; to: string; angle: number } | null
  line: { color: string; width: number } | null
  head: boolean
  tail: boolean
  flipH: boolean
  flipV: boolean
  rotation: number
  text: ShapeText | null
  /** The callout's first point, elbow and tip as fractions of the box, before it is placed. */
  pointer: { ax: number; ay: number; bx: number; by: number; tipX: number; tipY: number } | null
  /** An absolute sheet box in EMU, for a child of a DrawingML group. */
  box?: { x: number; y: number; width: number; height: number }
  order: number
}

export type ShapeRead = { shapes: ShapeAnchor[]; skipped: number }

type SimpleGeometry = {
  kind: 'rectangle' | 'ellipse' | 'line'
  round?: number | 'adjustment'
}

const GEOMETRY = new Map<string, SimpleGeometry>([
  ['rect', { kind: 'rectangle' }],
  ['roundRect', { kind: 'rectangle', round: 'adjustment' }],
  ['snipRoundRect', { kind: 'rectangle' }],
  ['callout2', { kind: 'rectangle' }],
  ['flowChartProcess', { kind: 'rectangle' }],
  ['flowChartAlternateProcess', { kind: 'rectangle', round: 0.16667 }],
  ['flowChartTerminator', { kind: 'rectangle', round: 0.5 }],
  ['ellipse', { kind: 'ellipse' }],
  ['flowChartConnector', { kind: 'ellipse' }],
  ['line', { kind: 'line' }],
  ['straightConnector1', { kind: 'line' }],
  ['bentConnector3', { kind: 'line' }],
])

const SCHEME: Record<string, number> = {
  dk1: 1,
  tx1: 1,
  lt1: 0,
  bg1: 0,
  dk2: 3,
  tx2: 3,
  lt2: 2,
  bg2: 2,
  accent1: 4,
  accent2: 5,
  accent3: 6,
  accent4: 7,
  accent5: 8,
  accent6: 9,
  hlink: 10,
  folHlink: 11,
}

export async function readShapes(
  zip: Zip,
  sheetPart: string,
  theme: ThemeScheme,
): Promise<ShapeRead> {
  const relationships = await relationshipsOf(zip, sheetPart)
  const target = [...relationships.values()].find(
    (path) => path.endsWith('.xml') && path.includes('/drawings/'),
  )
  let anchors: Element[] = []
  let all: Element[] = []
  if (target) {
    const document = parse(await readText(zip, target))
    all = [...document.getElementsByTagName('*')]
    anchors = [...elements(document, 'twoCellAnchor'), ...elements(document, 'oneCellAnchor')]
    if (anchors.length > LIMITS.pictures) overLimit('shape', LIMITS.pictures)
  }

  const shapes: ShapeAnchor[] = []
  let skipped = 0

  const addShape = (
    shape: Element,
    anchor: Element,
    box?: { x: number; y: number; width: number; height: number },
  ) => {
    const hidden = elements(shape, 'cNvPr')[0]?.getAttribute('hidden')
    if (hidden === '1' || hidden === 'true') return
    const properties = elements(shape, 'spPr')[0]
    const preset = properties ? elements(properties, 'prstGeom')[0]?.getAttribute('prst') : null
    const geometry = preset ? GEOMETRY.get(preset) : undefined
    const pathPreset = preset ? PATH_PRESETS.has(preset) : false
    if (!properties || !preset || (!geometry && !pathPreset)) {
      skipped += 1
      return
    }
    const kind: ShapeAnchor['kind'] = pathPreset ? 'path' : geometry!.kind

    let position: Pick<
      ShapeAnchor,
      'fromRow' | 'fromColumn' | 'fromRowOffset' | 'fromColumnOffset' | 'toRow' | 'toColumn' | 'toRowOffset' | 'toColumnOffset' | 'box'
    >
    const rotationDegrees = rotation(properties)
    const xfrm = frame(properties)
    const offset = xfrm ? [...xfrm.children].find((child) => child.localName === 'off') : undefined
    const extent = xfrm ? [...xfrm.children].find((child) => child.localName === 'ext') : undefined

    if (box) {
      position = {
        fromRow: 0,
        fromColumn: 0,
        fromRowOffset: 0,
        fromColumnOffset: 0,
        toRow: 0,
        toColumn: 0,
        toRowOffset: 0,
        toColumnOffset: 0,
        box,
      }
    } else if (rotationDegrees !== 0 && offset && extent) {
      position = {
        fromRow: 0,
        fromColumn: 0,
        fromRowOffset: 0,
        fromColumnOffset: 0,
        toRow: 0,
        toColumn: 0,
        toRowOffset: 0,
        toColumnOffset: 0,
        box: {
          x: Number(offset.getAttribute('x') ?? 0),
          y: Number(offset.getAttribute('y') ?? 0),
          width: Number(extent.getAttribute('cx') ?? 0),
          height: Number(extent.getAttribute('cy') ?? 0),
        },
      }
    } else {
      const from = corner(anchor, 'from')
      if (!from) {
        skipped += 1
        return
      }
      const to = corner(anchor, 'to') ?? oneCellCorner(anchor, from)
      position = {
        fromRow: from.row,
        fromColumn: from.column,
        fromRowOffset: from.rowOffset,
        fromColumnOffset: from.columnOffset,
        toRow: to.row,
        toColumn: to.column,
        toRowOffset: to.rowOffset,
        toColumnOffset: to.columnOffset,
      }
    }

    const style = elements(shape, 'style')[0]
    const ownFill = [...properties.children].some((child) =>
      ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill'].includes(child.localName),
    )
    const fillPattern = shapePattern(properties, theme)
    const fill = fillPattern
      ? (fillPattern.background ?? null)
      : (solid(properties, theme) ?? (ownFill ? null : styleFill(style, theme)))
    const gradient = gradientOf(properties, theme)
    const ownLine = [...properties.children].some((child) => child.localName === 'ln')
    const line = lineOf(properties, theme) ?? (ownLine ? null : styleLine(style, theme))
    const textBody = elements(shape, 'txBody')[0]
    const styleTextColor = style ? styleFontColor(style, theme) : null

    shapes.push({
      ...position,
      kind,
      ...(pathPreset
        ? { preset: { name: preset, adjustments: presetAdjustments(properties) } }
        : {}),
      round:
        kind === 'rectangle'
          ? geometry?.round === 'adjustment'
            ? radius(properties)
            : (geometry?.round ?? 0)
          : 0,
      fill,
      ...(fillPattern ? { fillPattern } : {}),
      gradient,
      line,
      head: arrow(properties, 'headEnd'),
      tail: arrow(properties, 'tailEnd'),
      flipH: frame(properties)?.getAttribute('flipH') === '1',
      flipV: frame(properties)?.getAttribute('flipV') === '1',
      rotation: rotationDegrees,
      text: textBody ? shapeText(textBody, theme, styleTextColor) : null,
      pointer: preset === 'callout2' ? pointer(properties) : null,
      order: 0,
    })
  }

  const groupChildren = (group: Element): Element[] =>
    [...group.children].filter((child) =>
      child.localName === 'sp' || child.localName === 'cxnSp' || child.localName === 'grpSp',
    )

  const expandGroup = (
    group: Element,
    parent: { x: number; y: number; sx: number; sy: number },
    anchor: Element,
  ) => {
    const properties = [...group.children].find((child) => child.localName === 'grpSpPr')
    const xfrm = properties
      ? [...properties.children].find((child) => child.localName === 'xfrm')
      : undefined
    const off = xfrm ? [...xfrm.children].find((child) => child.localName === 'off') : undefined
    const ext = xfrm ? [...xfrm.children].find((child) => child.localName === 'ext') : undefined
    const chOff = xfrm ? [...xfrm.children].find((child) => child.localName === 'chOff') : undefined
    const chExt = xfrm ? [...xfrm.children].find((child) => child.localName === 'chExt') : undefined
    const offX = Number(off?.getAttribute('x') ?? 0)
    const offY = Number(off?.getAttribute('y') ?? 0)
    const extX = Number(ext?.getAttribute('cx') ?? 0)
    const extY = Number(ext?.getAttribute('cy') ?? 0)
    const chOffX = Number(chOff?.getAttribute('x') ?? 0)
    const chOffY = Number(chOff?.getAttribute('y') ?? 0)
    const chExtX = Number(chExt?.getAttribute('cx') ?? 0)
    const chExtY = Number(chExt?.getAttribute('cy') ?? 0)

    const boxX = parent.x + offX * parent.sx
    const boxY = parent.y + offY * parent.sy
    const boxWidth = extX * parent.sx
    const boxHeight = extY * parent.sy
    const sx = chExtX > 0 ? boxWidth / chExtX : 1
    const sy = chExtY > 0 ? boxHeight / chExtY : 1
    const childMap = { x: boxX - chOffX * sx, y: boxY - chOffY * sy, sx, sy }

    for (const child of groupChildren(group)) {
      if (child.localName === 'grpSp') {
        expandGroup(child, childMap, anchor)
        continue
      }
      const shapeProperties = elements(child, 'spPr')[0]
      const xfrm = shapeProperties ? frame(shapeProperties) : undefined
      const off = xfrm ? [...xfrm.children].find((entry) => entry.localName === 'off') : undefined
      const ext = xfrm ? [...xfrm.children].find((entry) => entry.localName === 'ext') : undefined
      if (!xfrm || !off || !ext) {
        skipped += 1
        continue
      }
      const box = {
        x: childMap.x + Number(off.getAttribute('x') ?? 0) * childMap.sx,
        y: childMap.y + Number(off.getAttribute('y') ?? 0) * childMap.sy,
        width: Number(ext.getAttribute('cx') ?? 0) * childMap.sx,
        height: Number(ext.getAttribute('cy') ?? 0) * childMap.sy,
      }
      addShape(child, anchor, box)
    }
  }

  for (const anchor of anchors) {
    const first = shapes.length
    for (const child of [...anchor.children]) {
      if (child.localName === 'sp' || child.localName === 'cxnSp') {
        addShape(child, anchor)
      } else if (child.localName === 'grpSp') {
        expandGroup(child, { x: 0, y: 0, sx: 1, sy: 1 }, anchor)
      }
    }
    const anchorOrder = all.indexOf(anchor) * 1000
    for (let index = first; index < shapes.length; index += 1) {
      shapes[index]!.order = anchorOrder + (index - first)
    }
  }

  const vmlTarget = [...relationships.values()].find((path) => path.toLowerCase().endsWith('.vml'))
  if (vmlTarget && zip.entries.has(vmlTarget)) {
    const vml = parseVml(await readText(zip, vmlTarget))
    if (vml) {
      const legacy = vmlShapes(vml)
      shapes.push(...legacy.shapes)
      skipped += legacy.skipped
    }
  }

  return { shapes, skipped }
}

const VML_SYSTEM_COLORS: Record<string, string> = {
  buttonface: 'rgb(236, 233, 216)',
  btnface: 'rgb(236, 233, 216)',
  buttontext: 'rgb(0, 0, 0)',
  window: 'rgb(255, 255, 255)',
  windowtext: 'rgb(0, 0, 0)',
  windowframe: 'rgb(0, 0, 0)',
  captiontext: 'rgb(0, 0, 0)',
  highlight: 'rgb(0, 120, 215)',
  highlighttext: 'rgb(255, 255, 255)',
  graytext: 'rgb(109, 109, 109)',
}

const VML_NAMED_COLORS: Record<string, string> = {
  black: 'rgb(0, 0, 0)',
  white: 'rgb(255, 255, 255)',
  red: 'rgb(255, 0, 0)',
  green: 'rgb(0, 128, 0)',
  blue: 'rgb(0, 0, 255)',
  yellow: 'rgb(255, 255, 0)',
  gray: 'rgb(128, 128, 128)',
  grey: 'rgb(128, 128, 128)',
  silver: 'rgb(192, 192, 192)',
  maroon: 'rgb(128, 0, 0)',
  navy: 'rgb(0, 0, 128)',
  olive: 'rgb(128, 128, 0)',
  purple: 'rgb(128, 0, 128)',
  teal: 'rgb(0, 128, 128)',
  aqua: 'rgb(0, 255, 255)',
  fuchsia: 'rgb(255, 0, 255)',
  lime: 'rgb(0, 255, 0)',
}

function vmlColor(raw: string | null | undefined): string | null {
  if (!raw) return null
  const value = raw.trim()
  const system = value.replace(/\s*\[\d+\]\s*$/, '').toLowerCase()
  if (VML_SYSTEM_COLORS[system]) return VML_SYSTEM_COLORS[system]

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)
  if (hex) {
    const digits =
      hex[1].length === 3
        ? [...hex[1]].map((digit) => digit + digit).join('')
        : hex[1]
    const [red, green, blue] = [0, 2, 4].map((start) =>
      parseInt(digits.slice(start, start + 2), 16),
    )
    return `rgb(${red}, ${green}, ${blue})`
  }

  const named = VML_NAMED_COLORS[value.toLowerCase()]
  if (named) return named

  const rgb = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(value)
  if (rgb) {
    return `rgb(${Number(rgb[1])}, ${Number(rgb[2])}, ${Number(rgb[3])})`
  }
  return null
}

function vmlLength(raw: string | null): number {
  if (!raw) return 1
  const match = /^\s*([\d.]+)\s*(pt|px|in|cm|mm)?\s*$/i.exec(raw)
  if (!match) return 1
  const number = Number(match[1])
  if (!Number.isFinite(number) || number <= 0) return 1
  const unit = (match[2] ?? 'pt').toLowerCase()
  const px =
    unit === 'px'
      ? number
      : unit === 'in'
        ? number * 96
        : unit === 'cm'
          ? (number * 96) / 2.54
          : unit === 'mm'
            ? (number * 96) / 25.4
            : (number * 96) / 72
  return Math.max(1, px)
}

function vmlText(shape: Element): ShapeText | null {
  const box = elements(shape, 'textbox')[0]
  if (!box) return null
  const value = (box.textContent ?? '').replace(/\s+/g, ' ').trim()
  if (value === '') return null

  const font = elements(box, 'font')[0]
  const div = elements(box, 'div')[0]
  const alignment = /text-align\s*:\s*(left|center|right)/i.exec(div?.getAttribute('style') ?? '')
  const align: ShapeText['align'] = alignment
    ? (alignment[1].toLowerCase() as ShapeText['align'])
    : 'center'
  const style = font?.getAttribute('style') ?? ''
  const rawSize = Number(font?.getAttribute('size'))
  const size = Number.isFinite(rawSize) && rawSize > 0 ? (rawSize > 50 ? rawSize / 20 : rawSize) : 11
  const color = vmlColor(font?.getAttribute('color')) ?? 'rgb(0, 0, 0)'

  return {
    value,
    size,
    bold: /font-weight\s*:\s*(?:bold|[6-9]00)/i.test(style),
    italic: /font-style\s*:\s*italic/i.test(style),
    color,
    align,
    wrap: false,
  }
}

function vmlShapes(document: Document): { shapes: ShapeAnchor[]; skipped: number } {
  const shapes: ShapeAnchor[] = []
  let skipped = 0
  const all = [...document.getElementsByTagName('*')]

  for (const shape of elements(document, 'shape')) {
    const style = shape.getAttribute('style') ?? ''
    if (/(?:^|;)\s*(?:visibility\s*:\s*hidden|display\s*:\s*none)/i.test(style)) continue
    const client = elements(shape, 'ClientData')[0]
    const type = client?.getAttribute('ObjectType')
    if (!type || type === 'Note' || type === 'Pict') continue

    const anchor = (elements(shape, 'Anchor')[0]?.textContent ?? '')
      .split(',')
      .map((value) => Number(value.trim()))
    if (anchor.length < 8 || !anchor.slice(0, 8).every((value) => Number.isFinite(value))) {
      skipped += 1
      continue
    }
    if (shapes.length >= LIMITS.pictures) overLimit('shape', LIMITS.pictures)

    const filled = shape.getAttribute('filled')
    const fill = filled === 'f' ? null : vmlColor(shape.getAttribute('fillcolor'))
    const stroked = shape.getAttribute('stroked')
    const strokeColor = vmlColor(shape.getAttribute('strokecolor'))
    const line =
      stroked !== 'f' && strokeColor
        ? { color: strokeColor, width: vmlLength(shape.getAttribute('strokeweight')) }
        : null

    shapes.push({
      fromRow: anchor[2],
      fromColumn: anchor[0],
      fromRowOffset: anchor[3] * EMU_PER_PIXEL,
      fromColumnOffset: anchor[1] * EMU_PER_PIXEL,
      toRow: anchor[6],
      toColumn: anchor[4],
      toRowOffset: anchor[7] * EMU_PER_PIXEL,
      toColumnOffset: anchor[5] * EMU_PER_PIXEL,
      kind: 'rectangle',
      round: 0,
      fill,
      gradient: null,
      line,
      head: false,
      tail: false,
      flipH: false,
      flipV: false,
      rotation: 0,
      text: vmlText(shape),
      pointer: null,
      order: 1_000_000 + all.indexOf(shape) * 1000,
    })
  }

  return { shapes, skipped }
}

/** A shape anchored to one cell states its size in the anchor instead of a corner. */
function oneCellCorner(anchor: Element, from: Corner): Corner {
  const ext = elements(anchor, 'ext')[0]
  if (!ext) return from

  return {
    row: from.row,
    column: from.column,
    rowOffset: from.rowOffset + Number(ext.getAttribute('cy') ?? 0),
    columnOffset: from.columnOffset + Number(ext.getAttribute('cx') ?? 0),
  }
}

function solid(properties: Element, theme: ThemeScheme): string | null {
  const holder = [...properties.children].find((child) => child.localName === 'solidFill')
  return holder ? drawingColor(holder, theme) : null
}

function shapePattern(properties: Element, theme: ThemeScheme): FillPattern | null {
  const holder = [...properties.children].find((child) => child.localName === 'pattFill')
  if (!holder) return null
  const kind = patternFromDrawingName(holder.getAttribute('prst') ?? '')
  if (!kind) return null
  const foregroundHolder = [...holder.children].find((child) => child.localName === 'fgClr')
  const backgroundHolder = [...holder.children].find((child) => child.localName === 'bgClr')
  return {
    kind,
    foreground: (foregroundHolder ? drawingColor(foregroundHolder, theme) : null) ?? 'rgb(0, 0, 0)',
    background: backgroundHolder ? drawingColor(backgroundHolder, theme) : null,
  }
}

function styleFill(style: Element | undefined, theme: ThemeScheme): string | null {
  const reference = style ? [...style.children].find((child) => child.localName === 'fillRef') : undefined
  if (!reference || reference.getAttribute('idx') === '0') return null
  return drawingColor(reference, theme)
}

function styleLine(style: Element | undefined, theme: ThemeScheme): ShapeAnchor['line'] {
  const reference = style ? [...style.children].find((child) => child.localName === 'lnRef') : undefined
  if (!reference || reference.getAttribute('idx') === '0') return null
  const color = drawingColor(reference, theme)
  return color ? { color, width: 1 } : null
}

function styleFontColor(style: Element, theme: ThemeScheme): string | null {
  const reference = [...style.children].find((child) => child.localName === 'fontRef')
  return reference ? drawingColor(reference, theme) : null
}

function gradientOf(
  properties: Element,
  theme: ThemeScheme,
): ShapeAnchor['gradient'] {
  const holder = [...properties.children].find((child) => child.localName === 'gradFill')
  if (!holder) return null

  const stops = elements(holder, 'gs')
    .map((stop) => drawingColor(stop, theme))
    .filter((color): color is string => Boolean(color))
  if (stops.length < 2) return null

  const angle = Number(elements(holder, 'lin')[0]?.getAttribute('ang') ?? 0) / 60000
  return { from: stops[0], to: stops[stops.length - 1], angle: Number.isFinite(angle) ? angle : 0 }
}

function lineOf(properties: Element, theme: ThemeScheme): ShapeAnchor['line'] {
  const ln = [...properties.children].find((child) => child.localName === 'ln')
  if (!ln) return null

  const color = drawingColor(ln, theme)
  if (!color) return null

  const width = Number(ln.getAttribute('w') ?? 0) / EMU_PER_PIXEL
  return { color, width: Number.isFinite(width) && width > 0 ? Math.max(1, width) : 1 }
}

function arrow(properties: Element, name: string): boolean {
  const ln = [...properties.children].find((child) => child.localName === 'ln')
  const end = ln ? [...ln.children].find((child) => child.localName === name) : undefined
  const type = end?.getAttribute('type')
  return Boolean(type) && type !== 'none'
}

function frame(properties: Element): Element | undefined {
  return [...properties.children].find((child) => child.localName === 'xfrm')
}

const CALLOUT2_POINTER_DEFAULTS: Record<string, number> = {
  adj1: 18750,
  adj2: -8333,
  adj3: 18750,
  adj4: -16667,
  adj5: 112500,
  adj6: -46667,
}

/**
 * The callout's first point, elbow and tip. DrawingML stores each point's
 * vertical adjustment first and horizontal second, with preset defaults for
 * values the file omits.
 */
function pointer(
  properties: Element,
): { ax: number; ay: number; bx: number; by: number; tipX: number; tipY: number } | null {
  const geometry = elements(properties, 'prstGeom')[0]
  if (!geometry) return null

  const values = new Map<string, number>()
  for (const adjustment of elements(geometry, 'gd')) {
    const name = adjustment.getAttribute('name')
    const value = Number((adjustment.getAttribute('fmla') ?? '').replace('val ', ''))
    if (name && Number.isFinite(value)) values.set(name, value / 100000)
  }
  const value = (name: string): number =>
    values.get(name) ?? (CALLOUT2_POINTER_DEFAULTS[name] as number) / 100000

  return {
    ax: value('adj2'),
    ay: value('adj1'),
    bx: value('adj4'),
    by: value('adj3'),
    tipX: value('adj6'),
    tipY: value('adj5'),
  }
}

function rotation(properties: Element): number {
  const value = Number(frame(properties)?.getAttribute('rot') ?? 0) / 60000
  return Number.isFinite(value) ? value : 0
}

function radius(properties: Element): number {
  const adjustment = Number(
    elements(properties, 'gd')[0]?.getAttribute('fmla')?.replace('val ', '') ?? 16667,
  )
  return Number.isFinite(adjustment) ? adjustment / 100000 : 0.16667
}

/** The adjustment fractions of a preset shape, ignoring unknown or unreadable values. */
function presetAdjustments(properties: Element): Record<string, number> {
  const geometry = elements(properties, 'prstGeom')[0]
  const values: Record<string, number> = {}
  if (!geometry) return values
  for (const adjustment of elements(geometry, 'gd')) {
    const name = adjustment.getAttribute('name')
    if (name !== 'adj' && name !== 'adj1' && name !== 'adj2') continue
    const formula = adjustment.getAttribute('fmla') ?? ''
    const match = /^val\s+(-?\d+(?:\.\d+)?)$/.exec(formula.trim())
    if (!match) continue
    const value = Number(match[1])
    if (Number.isFinite(value)) values[name] = value / 100000
  }
  return values
}

/** The first colour inside a node, in the spelling DrawingML uses. */
function drawingColor(node: Element, theme: ThemeScheme): string | null {
  const srgb = elements(node, 'srgbClr')[0]
  if (srgb) {
    const value = srgb.getAttribute('val') ?? ''
    return resolveColor({ rgb: `FF${value}` }, theme)
  }

  const scheme = elements(node, 'schemeClr')[0]
  if (!scheme) return null

  const index = SCHEME[scheme.getAttribute('val') ?? '']
  const base = resolveColor({ theme: String(index) }, theme)
  if (!base || index === undefined) return null

  const tint = Number(elements(scheme, 'tint')[0]?.getAttribute('val') ?? 0) / 100000
  const shade = Number(elements(scheme, 'shade')[0]?.getAttribute('val') ?? 100000) / 100000
  const amount = Number.isFinite(tint) && tint !== 0 ? tint : Number.isFinite(shade) ? shade - 1 : 0

  return amount === 0 ? base : tintColor(base, amount)
}

function shapeText(body: Element, theme: ThemeScheme, fallbackColor?: string | null): ShapeText | null {
  const paragraphNodes = [...body.children].filter((child) => child.localName === 'p')
  const fallback = fallbackColor ?? '#000000'
  const paragraphs = paragraphNodes.map((paragraph) => {
    const properties = [...paragraph.children].find((child) => child.localName === 'pPr')
    const alignment = properties?.getAttribute('algn') ?? 'l'
    const align: ShapeText['align'] = alignment === 'ctr' ? 'center' : alignment === 'r' ? 'right' : 'left'
    const runs: NonNullable<ShapeText['paragraphs']>[number]['runs'] = []
    for (const child of [...paragraph.children]) {
      if (child.localName !== 'r' && child.localName !== 'fld') continue
      const runProperties = [...child.children].find((entry) => entry.localName === 'rPr')
      const value = [...child.children]
        .filter((entry) => entry.localName === 't')
        .map((entry) => entry.textContent ?? '')
        .join('')
      if (value === '') continue
      const rawSize = Number(runProperties?.getAttribute('sz') ?? 1800) / 100
      runs.push({
        value,
        size: Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 18,
        bold: runProperties?.getAttribute('b') === '1',
        italic: runProperties?.getAttribute('i') === '1',
        color: (runProperties ? drawingColor(runProperties, theme) : null) ?? fallback,
      })
    }
    return { align, runs }
  })
  const value = paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.value).join(''))
    .join('\n')
    .trim()
  if (value === '') return null

  const firstRun = paragraphs.flatMap((paragraph) => paragraph.runs)[0]
  const run = elements(body, 'rPr')[0] ?? elements(body, 'defRPr')[0]
  const paragraph = paragraphNodes[0]
    ? [...paragraphNodes[0].children].find((child) => child.localName === 'pPr')
    : undefined
  const alignment = paragraph?.getAttribute('algn') ?? 'l'
  const size = firstRun?.size ?? Number(run?.getAttribute('sz') ?? 1800) / 100
  const rich = paragraphs.length > 1 || paragraphs.some((entry) => entry.runs.length > 1)

  return {
    value,
    size: Number.isFinite(size) && size > 0 ? size : 18,
    bold: firstRun?.bold ?? run?.getAttribute('b') === '1',
    italic: firstRun?.italic ?? run?.getAttribute('i') === '1',
    color: firstRun?.color ?? (run ? drawingColor(run, theme) : null) ?? fallback,
    align: alignment === 'ctr' ? 'center' : alignment === 'r' ? 'right' : 'left',
    wrap: elements(body, 'bodyPr')[0]?.getAttribute('wrap') !== 'none',
    ...(rich ? { paragraphs } : {}),
  }
}
