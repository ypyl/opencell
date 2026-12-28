import { buildZip } from './zip-builder'

export function bytes(...parts: (number[] | Uint8Array)[]): Uint8Array {
  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

export const u8 = (value: number): number[] => [value & 0xff]
export const u16 = (value: number): number[] => [value & 0xff, (value >> 8) & 0xff]
export const u32 = (value: number): number[] => [
  value & 0xff,
  (value >> 8) & 0xff,
  (value >> 16) & 0xff,
  (value >>> 24) & 0xff,
]
export const i32 = (value: number): number[] => u32(value >>> 0)
export const f64 = (value: number): number[] => {
  const buffer = new ArrayBuffer(8)
  new DataView(buffer).setFloat64(0, value, true)
  return [...new Uint8Array(buffer)]
}

export function wideString(text: string): number[] {
  const utf16 = new Uint8Array(text.length * 2)
  const view = new DataView(utf16.buffer)
  for (let index = 0; index < text.length; index += 1) {
    view.setUint16(index * 2, text.charCodeAt(index), true)
  }
  return [...u32(text.length), ...utf16]
}

export function nullableWideString(text: string | null): number[] {
  if (!text) return u32(0xffffffff)
  return wideString(text)
}

export type RichRunSpec = { ich: number; ifnt: number }

export function richString(text: string, runs: RichRunSpec[] = []): number[] {
  const body = [...wideString(text)]
  if (runs.length === 0) return [...u8(0), ...body]
  return [
    ...u8(0x01),
    ...body,
    ...u32(runs.length),
    ...runs.flatMap((run) => [...u16(run.ich), ...u16(run.ifnt)]),
  ]
}

export function record(id: number, data: number[] | Uint8Array = []): Uint8Array {
  const payload = data instanceof Uint8Array ? data : new Uint8Array(data)
  const header: number[] = []
  if (id < 0x80) header.push(id)
  else {
    header.push((id & 0x7f) | 0x80)
    header.push((id >> 7) & 0x7f)
  }
  let length = payload.length
  do {
    let byte = length & 0x7f
    length >>>= 7
    if (length > 0) byte |= 0x80
    header.push(byte)
  } while (length > 0)
  return bytes(new Uint8Array(header), payload)
}

export type ColorSpec = [number, number, number] | { theme: number; tint?: number } | null

function brtColor(color: ColorSpec): number[] {
  if (!color) return [0, 0, 0, 0, 0, 0, 0, 0]
  if (Array.isArray(color)) {
    const [red, green, blue] = color
    return [0x04, 0, 0, 0, red, green, blue, 255]
  }
  const rawTint = color.tint ? Math.round(color.tint * (color.tint > 0 ? 32767 : 32768)) : 0
  return [0x06, color.theme, ...u16(rawTint & 0xffff), 0, 0, 0, 255]
}

export type FontSpec = {
  size?: number
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  color?: ColorSpec
  name?: string
}

export type FillSpec = { pattern?: number; color?: ColorSpec; background?: ColorSpec }

export type BorderSideSpec = { style: number; color?: ColorSpec }

export type BorderSpec = {
  top?: BorderSideSpec
  bottom?: BorderSideSpec
  left?: BorderSideSpec
  right?: BorderSideSpec
}

export type XfSpec = {
  numFmtId?: number
  fontId?: number
  fillId?: number
  borderId?: number
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'middle' | 'bottom'
  wrap?: boolean
  rotation?: number
}

export type DxfSpec = {
  fill?: ColorSpec
  fillPattern?: number
  fillForeground?: ColorSpec
  fillBackground?: ColorSpec
  textColor?: ColorSpec
  bold?: boolean
  italic?: boolean
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'middle' | 'bottom'
  border?: BorderSpec
  vertical?: BorderSideSpec
  horizontal?: BorderSideSpec
}

export type TableStyleSpec = {
  name: string
  elements: { type: number; size?: number; dxfId: number }[]
}

export type StylesSpec = {
  formats?: { id: number; code: string }[]
  fonts?: FontSpec[]
  fills?: FillSpec[]
  borders?: BorderSpec[]
  cellXfs?: XfSpec[]
  dxfs?: DxfSpec[]
  tableStyles?: { defaultTableStyle?: string | null; styles?: TableStyleSpec[] } | null
}

function fontRecord(font: FontSpec): Uint8Array {
  const size = Math.round((font.size ?? 11) * 20)
  const flags = (font.bold ? 0x01 : 0) | (font.italic ? 0x02 : 0) | (font.strike ? 0x08 : 0)
  return record(0x002b, [
    ...u16(size),
    ...u16(flags),
    ...u16(font.bold ? 0x02bc : 0x0190),
    ...u16(0),
    ...u8(font.underline ? 1 : 0),
    ...u8(0),
    ...u8(0),
    ...u8(0),
    ...brtColor(font.color ?? null),
    ...u8(0),
    ...wideString(font.name ?? 'Calibri'),
  ])
}

function fillRecord(fill: FillSpec): Uint8Array {
  const pattern = fill.pattern ?? 0
  if (pattern === 0) return record(0x002d, [...u32(0), ...brtColor(null), ...brtColor(null)])
  return record(0x002d, [
    ...u32(pattern),
    ...brtColor(fill.color ?? null),
    ...brtColor(fill.background ?? null),
  ])
}

function blxf(side: BorderSideSpec | undefined): number[] {
  return [...u8(side?.style ?? 0), 0, ...brtColor(side?.color ?? null)]
}

function borderRecord(border: BorderSpec): Uint8Array {
  return record(0x002e, [
    0,
    ...blxf(border.top),
    ...blxf(border.bottom),
    ...blxf(border.left),
    ...blxf(border.right),
    ...blxf(undefined),
  ])
}

function xfRecord(xf: XfSpec, styleXf = false): Uint8Array {
  const align =
    xf.align === 'left' ? 1 : xf.align === 'center' ? 2 : xf.align === 'right' ? 3 : 0
  const valign = xf.valign === 'top' ? 0 : xf.valign === 'middle' ? 1 : xf.valign === 'bottom' ? 2 : 0
  const flags = align | (valign << 3) | (xf.wrap ? 0x40 : 0)
  return record(0x002f, [
    ...u16(styleXf ? 0xffff : 0),
    ...u16(xf.numFmtId ?? 0),
    ...u16(xf.fontId ?? 0),
    ...u16(xf.fillId ?? 0),
    ...u16(xf.borderId ?? 0),
    ...u8(xf.rotation ?? 0),
    ...u8(0),
    ...u8(flags),
    ...u8(0),
    ...u16(0),
  ])
}

function xfProp(type: number, data: number[]): number[] {
  return [...u16(type), ...u16(data.length + 4), ...data]
}

function dxfRecord(dxf: DxfSpec): Uint8Array {
  const props: number[][] = []
  if (dxf.fillPattern !== undefined) props.push(xfProp(0x0000, u32(dxf.fillPattern)))
  if (dxf.fillForeground) props.push(xfProp(0x0001, brtColor(dxf.fillForeground)))
  if (dxf.fillBackground) props.push(xfProp(0x0002, brtColor(dxf.fillBackground)))
  if (dxf.fill) props.push(xfProp(0x0002, brtColor(dxf.fill)))
  if (dxf.textColor) props.push(xfProp(0x0005, brtColor(dxf.textColor)))
  if (dxf.bold) props.push(xfProp(0x0019, u16(0x02bc)))
  if (dxf.italic) props.push(xfProp(0x001c, u8(1)))
  if (dxf.align) {
    const value = dxf.align === 'left' ? 1 : dxf.align === 'center' ? 2 : 3
    props.push(xfProp(0x000f, u8(value)))
  }
  if (dxf.valign) {
    const value = dxf.valign === 'top' ? 0 : dxf.valign === 'middle' ? 1 : 2
    props.push(xfProp(0x0010, u8(value)))
  }
  const border = dxf.border
  if (border?.top) props.push(xfProp(0x0006, [...brtColor(border.top.color ?? null), ...u16(border.top.style)]))
  if (border?.bottom) props.push(xfProp(0x0007, [...brtColor(border.bottom.color ?? null), ...u16(border.bottom.style)]))
  if (border?.left) props.push(xfProp(0x0008, [...brtColor(border.left.color ?? null), ...u16(border.left.style)]))
  if (border?.right) props.push(xfProp(0x0009, [...brtColor(border.right.color ?? null), ...u16(border.right.style)]))
  if (dxf.vertical) props.push(xfProp(0x000b, [...brtColor(dxf.vertical.color ?? null), ...u16(dxf.vertical.style)]))
  if (dxf.horizontal) props.push(xfProp(0x000c, [...brtColor(dxf.horizontal.color ?? null), ...u16(dxf.horizontal.style)]))
  return record(0x01fb, [
    ...u16(0x8000),
    ...u16(0),
    ...u16(props.length),
    ...props.flat(),
  ])
}

export function buildStyles(spec: StylesSpec = {}): Uint8Array {
  const formats = spec.formats ?? []
  const fonts = spec.fonts ?? [{}]
  const fills = spec.fills ?? [{}]
  const borders = spec.borders ?? [{}]
  const cellXfs = spec.cellXfs ?? [{}]
  const dxfs = spec.dxfs ?? []
  const parts: Uint8Array[] = [
    record(0x0116),
    record(0x0267, u32(formats.length)),
    ...formats.map((format) => record(0x002c, [...u16(format.id), ...wideString(format.code)])),
    record(0x0268),
    record(0x0263, u32(fonts.length)),
    ...fonts.map(fontRecord),
    record(0x0264),
    record(0x025b, u32(fills.length)),
    ...fills.map(fillRecord),
    record(0x025c),
    record(0x0265, u32(borders.length)),
    ...borders.map(borderRecord),
    record(0x0266),
    record(0x0272, u32(1)),
    xfRecord({}, true),
    record(0x0273),
    record(0x0269, u32(cellXfs.length)),
    ...cellXfs.map((xf) => xfRecord(xf)),
    record(0x026a),
    record(0x01f9, u32(dxfs.length)),
    ...dxfs.map(dxfRecord),
    record(0x01fa),
    ...(spec.tableStyles
      ? [
          record(0x01fc, [
            ...u32(spec.tableStyles.styles?.length ?? 0),
            ...nullableWideString(spec.tableStyles.defaultTableStyle ?? null),
            ...nullableWideString(null),
          ]),
          ...(spec.tableStyles.styles ?? []).flatMap((style) => [
            record(0x01fe, [
              ...u16(0x0004),
              ...u32(style.elements.length),
              ...nullableWideString(style.name),
            ]),
            ...style.elements.map((entry) =>
              record(0x0200, [...u32(entry.type), ...u32(entry.size ?? 1), ...u32(entry.dxfId)]),
            ),
            record(0x01ff),
          ]),
          record(0x01fd),
        ]
      : []),
    record(0x0117),
  ]
  return bytes(...parts)
}

export function rowRecord(
  row: number,
  options: { hidden?: boolean; height?: number; style?: number } = {},
): Uint8Array {
  const twips = options.height === undefined ? 0 : Math.round(options.height * 15)
  const flags = (options.hidden ? 0x10 : 0) | (options.height === undefined ? 0 : 0x20)
  return record(0x0000, [
    ...u32(row - 1),
    ...u32(options.style ?? 0),
    ...u16(twips),
    0,
    ...u8(flags),
    ...u32(0),
  ])
}

export function colRecord(
  first: number,
  last: number,
  options: { hidden?: boolean; width?: number } = {},
): Uint8Array {
  const width = options.width ?? 8.43
  return record(0x003c, [
    ...u32(first - 1),
    ...u32(last - 1),
    ...u32(Math.round(width * 256)),
    ...u32(0),
    ...u16((options.hidden ? 0x01 : 0) | 0x02),
  ])
}

function cellHeader(col: number, style = 0): number[] {
  return [col - 1, 0, 0, 0, style & 0xff, (style >> 8) & 0xff, (style >> 16) & 0xff, 0]
}

export function cellBlank(col: number, style = 0): Uint8Array {
  return record(0x0001, cellHeader(col, style))
}
export function cellReal(col: number, value: number, style = 0): Uint8Array {
  return record(0x0005, [...cellHeader(col, style), ...f64(value)])
}
export function cellBool(col: number, value: boolean, style = 0): Uint8Array {
  return record(0x0004, [...cellHeader(col, style), value ? 1 : 0])
}
export function cellError(col: number, code: number, style = 0): Uint8Array {
  return record(0x0003, [...cellHeader(col, style), code])
}
export function cellText(col: number, value: string, style = 0): Uint8Array {
  return record(0x0006, [...cellHeader(col, style), ...wideString(value)])
}
export function cellShared(col: number, index: number, style = 0): Uint8Array {
  return record(0x0007, [...cellHeader(col, style), ...u32(index)])
}
export function cellFmlaNum(col: number, value: number, style = 0): Uint8Array {
  return record(0x0009, [...cellHeader(col, style), ...f64(value), ...u16(0), ...u32(0)])
}
export function cellFmlaString(col: number, value: string, style = 0): Uint8Array {
  return record(0x0008, [
    ...cellHeader(col, style),
    ...wideString(value),
    ...u16(0),
    ...u32(0),
  ])
}
export function cellRString(
  col: number,
  value: string,
  style = 0,
  runs: RichRunSpec[] = [],
): Uint8Array {
  return record(0x003e, [...cellHeader(col, style), ...richString(value, runs)])
}
export function cellShortReal(_col: number, value: number, style = 0): Uint8Array {
  return record(0x0010, [...[style & 0xff, (style >> 8) & 0xff, (style >> 16) & 0xff, 0], ...f64(value)])
}

export function hyperlinkRecord(
  row: number,
  column: number,
  relId: string,
  location = '',
): Uint8Array {
  return record(0x01ee, [
    ...u32(row - 1),
    ...u32(row - 1),
    ...u32(column - 1),
    ...u32(column - 1),
    ...nullableWideString(relId),
    ...wideString(location),
    ...wideString(''),
    ...wideString(''),
  ])
}

export type CommentSpec = { row: number; column: number; author: number; text: string }

export function buildComments(authors: string[], comments: CommentSpec[]): Uint8Array {
  const parts: Uint8Array[] = [
    record(0x0274),
    record(0x0276),
    ...authors.map((author) => record(0x0278, wideString(author))),
    record(0x0277),
    record(0x0279),
  ]
  for (const comment of comments) {
    parts.push(
      record(0x027b, [
        ...u32(comment.author),
        ...u32(comment.row - 1),
        ...u32(comment.row - 1),
        ...u32(comment.column - 1),
        ...u32(comment.column - 1),
        ...new Array(16).fill(0),
      ]),
      record(0x027d, richString(comment.text)),
      record(0x027c),
    )
  }
  parts.push(record(0x027a), record(0x0275))
  return bytes(...parts)
}

export function formulaInt(value: number): number[] {
  return [0x1e, ...u16(value)]
}

export function formulaNum(value: number): number[] {
  return [0x1f, ...f64(value)]
}

export function formulaStr(text: string): number[] {
  const data: number[] = []
  for (let index = 0; index < text.length; index += 1) data.push(...u16(text.charCodeAt(index)))
  return [0x17, ...u16(text.length), ...data]
}

export function formulaRef(
  row: number,
  column: number,
  options: { absoluteRow?: boolean; absoluteColumn?: boolean } = {},
): number[] {
  const colRelative = options.absoluteColumn ? 0 : 0x4000
  const rowRelative = options.absoluteRow ? 0 : 0x8000
  return [0x24, ...u32(row - 1), ...u16((column - 1) | colRelative | rowRelative)]
}

export function formulaArea(
  firstRow: number,
  firstColumn: number,
  lastRow: number,
  lastColumn: number,
): number[] {
  return [
    0x25,
    ...u32(firstRow - 1),
    ...u32(lastRow - 1),
    ...u16(firstColumn - 1),
    ...u16(lastColumn - 1),
  ]
}

export function formulaFunc(id: number): number[] {
  return [0x21, ...u16(id)]
}

export function formulaFuncVar(id: number, argc: number): number[] {
  return [0x22, argc & 0xff, ...u16(id)]
}

export type CFRuleSpec = {
  type: number
  template: number
  dxfId: number
  priority?: number
  param?: number
  flags?: number
  strParam?: string | null
  formulas?: (number[] | null)[]
  activity?: number[]
  guid?: number[]
  fGuid?: number
}

export type RangeSpec = { r1: number; r2: number; c1: number; c2: number }

export function beginConditionalFormatting(ranges: RangeSpec[]): Uint8Array {
  return record(0x01cd, [
    ...u32(1),
    ...u32(0),
    ...u32(ranges.length),
    ...ranges.flatMap((range) => [
      ...u32(range.r1 - 1),
      ...u32(range.r2 - 1),
      ...u32(range.c1 - 1),
      ...u32(range.c2 - 1),
    ]),
  ])
}

export function endConditionalFormatting(): Uint8Array {
  return record(0x01ce)
}

export function cfRuleRecord(spec: CFRuleSpec): Uint8Array {
  const visual = spec.type === 3 || spec.type === 4 || spec.type === 6
  const supplied = spec.formulas ?? []
  let formulas = supplied
  let activity = spec.activity
  if (visual && !activity) {
    const present = supplied.filter((formula): formula is number[] => Boolean(formula && formula.length))
    if (present.length === 1) {
      activity = present[0]!
      formulas = []
    }
  }
  const formula = (index: number) => (visual ? null : (formulas[index] ?? null))
  const f1 = formula(0)
  const f2 = formula(1)
  const f3 = activity ?? formula(2)
  const encoded = (bytes: number[] | null) =>
    bytes ? [...u32(bytes.length), ...bytes, ...u32(0)] : []
  return record(0x01cf, [
    ...u32(spec.type),
    ...u32(spec.template),
    ...u32(spec.dxfId),
    ...u32(spec.priority ?? 1),
    ...u32(spec.param ?? 0),
    ...u32(0),
    ...u32(0),
    ...u16(spec.flags ?? 0),
    ...u32(f1 ? f1.length : 0),
    ...u32(f2 ? f2.length : 0),
    ...u32(f3 ? f3.length : 0),
    ...nullableWideString(spec.strParam ?? null),
    ...encoded(f1),
    ...encoded(f2),
    ...encoded(f3),
  ])
}

export function endCfRule(): Uint8Array {
  return record(0x01d0)
}

export function cfRuleExtRecord(guid: number[]): Uint8Array {
  const bytes = new Array<number>(16).fill(0)
  for (let index = 0; index < Math.min(16, guid.length); index += 1) {
    bytes[index] = guid[index]!
  }
  return record(0x047a, [...u32(0), ...bytes])
}

export function beginIconSet(iconSet = 0, showValue = true, reverse = false): Uint8Array {
  const flags = (showValue ? 0 : 0x02) | (reverse ? 0x04 : 0)
  return record(0x01d1, [...u32(iconSet), ...u16(flags)])
}

export function endIconSet(): Uint8Array {
  return record(0x01d2)
}

export function beginDataBar(minLength = 10, maxLength = 90, showValue = true): Uint8Array {
  return record(0x01d3, [minLength & 0xff, maxLength & 0xff, showValue ? 1 : 0])
}

export function endDataBar(): Uint8Array {
  return record(0x01d4)
}

export function beginColorScale(): Uint8Array {
  return record(0x01d5)
}

export function endColorScale(): Uint8Array {
  return record(0x01d6)
}

export function beginDataBar14(
  minLength = 10,
  maxLength = 90,
  showValue = true,
  options: { direction?: number; axisPosition?: number; flags?: number } = {},
): Uint8Array {
  const flags = options.flags ?? 0
  return record(0x041b, [
    ...u32(0),
    minLength & 0xff,
    maxLength & 0xff,
    showValue ? 1 : 0,
    options.direction ?? 0,
    options.axisPosition ?? 0,
    flags & 0xff,
    (flags >> 8) & 0xff,
  ])
}

export function endDataBar14(): Uint8Array {
  return record(0x0484)
}

export function beginColorScale14(): Uint8Array {
  return record(0x0485)
}

export function endColorScale14(): Uint8Array {
  return record(0x0486)
}

export function cfvoRecord(type: number, numeric = 0, rgce?: number[]): Uint8Array {
  const formula = rgce
    ? [...u32(rgce.length), ...u32(rgce.length), ...rgce, ...u32(0)]
    : []
  return record(0x01d7, [
    ...u32(type),
    ...f64(numeric),
    ...u32(0),
    ...u32(0),
    ...u32(rgce ? rgce.length : 0),
    ...formula,
  ])
}

export function beginConditionalFormatting14(ranges: RangeSpec[]): Uint8Array {
  return record(0x0416, [
    ...u32(0x02),
    ...u32(1),
    ...u32(2),
    ...u32(ranges.length),
    ...ranges.flatMap((range) => [
      ...u32(range.r1 - 1),
      ...u32(range.r2 - 1),
      ...u32(range.c1 - 1),
      ...u32(range.c2 - 1),
    ]),
    ...u32(1),
    ...u32(0),
  ])
}

export function endConditionalFormatting14(): Uint8Array {
  return record(0x0417)
}

export function cfRule14Record(spec: CFRuleSpec): Uint8Array {
  const visual = spec.type === 3 || spec.type === 4 || spec.type === 6
  let formulas = spec.formulas ?? []
  let activity = spec.activity
  if (visual && !activity) {
    const present = formulas.filter((formula): formula is number[] => Boolean(formula && formula.length))
    if (present.length === 1) {
      activity = present[0]!
      formulas = []
    }
  } else if (visual) {
    formulas = []
  }
  const headerFormulas = activity ? [...formulas, activity] : formulas
  const header =
    headerFormulas.length > 0
      ? [
          ...u32(0x04),
          ...u32(headerFormulas.length),
          ...headerFormulas.flatMap((formula) =>
            formula ? [...u32(2), ...u32(formula.length), ...u32(0), ...formula] : [],
          ),
        ]
      : [...u32(0)]
  const formula = (index: number) => (visual ? null : (formulas[index] ?? null))
  const f1 = formula(0)
  const f2 = formula(1)
  const f3 = activity ?? formula(2)
  const guid = new Array<number>(16).fill(0)
  for (let index = 0; index < Math.min(16, (spec.guid ?? []).length); index += 1) {
    guid[index] = spec.guid![index]!
  }
  return record(0x0418, [
    ...header,
    ...u32(spec.type),
    ...u32(spec.template),
    ...u32(spec.dxfId),
    ...u32(spec.priority ?? 1),
    ...u32(spec.param ?? 0),
    ...u32(0),
    ...u32(0),
    ...u16(spec.flags ?? 0),
    ...u32(f1 ? f1.length : 0),
    ...u32(f2 ? f2.length : 0),
    ...u32(f3 ? f3.length : 0),
    ...u32(0),
    ...guid,
    ...u32(spec.fGuid ?? 0),
    ...nullableWideString(spec.strParam ?? null),
  ])
}

export function endCfRule14(): Uint8Array {
  return record(0x0419)
}

export function beginIconSet14(
  iconSet = 0,
  showValue = true,
  reverse = false,
  custom = false,
): Uint8Array {
  const flags = (custom ? 0x01 : 0) | (showValue ? 0 : 0x02) | (reverse ? 0x04 : 0)
  return record(0x041c, [...u32(0), ...u32(iconSet), ...u16(flags)])
}

export function endIconSet14(): Uint8Array {
  return record(0x0483)
}

export function cfvo14Record(type: number, numeric = 0, rgce?: number[]): Uint8Array {
  const header = rgce
    ? [...u32(0x04), ...u32(1), ...u32(2), ...u32(rgce.length), ...u32(0), ...rgce]
    : [...u32(0)]
  return record(0x041a, [
    ...header,
    ...u32(type),
    ...f64(numeric),
    ...u32(0),
    ...u32(0),
    ...u32(rgce ? rgce.length : 0),
  ])
}

export function cfIconRecord(iconSet: number, index: number): Uint8Array {
  return record(0x0458, [...u32(0), ...u32(iconSet), ...u32(index)])
}

export function colorRecord(color: ColorSpec): Uint8Array {
  return record(0x0234, brtColor(color))
}

export function color14Record(color: ColorSpec): Uint8Array {
  return record(0x041f, [...u32(0), ...brtColor(color)])
}

export type XlsbTableSpec = {
  range: RangeSpec
  styleName?: string | null
  stripes?: boolean
  headerDxfId?: number
  dataDxfId?: number
  headerBorderDxfId?: number
  totalRowCount?: number
  autoFilter?: RangeSpec | null
}

export function buildXlsbTable(spec: XlsbTableSpec): Uint8Array {
  const dxf = (value: number | undefined) =>
    u32(value === undefined || value < 0 ? 0xffffffff : value)
  return bytes(
    record(0x0157, [
      ...u32(spec.range.r1 - 1),
      ...u32(spec.range.r2 - 1),
      ...u32(spec.range.c1 - 1),
      ...u32(spec.range.c2 - 1),
      ...u32(0),
      ...u32(1),
      ...u32(1),
      ...u32(spec.totalRowCount ? 1 : 0),
      ...u32(0),
      ...dxf(spec.headerDxfId),
      ...dxf(spec.dataDxfId),
      ...u32(0xffffffff),
      ...u32(0xffffffff),
      ...dxf(spec.headerBorderDxfId),
      ...u32(0xffffffff),
      ...u32(0),
      ...nullableWideString('Table1'),
      ...nullableWideString('Table1'),
      ...nullableWideString(null),
      ...nullableWideString(null),
      ...nullableWideString(null),
      ...nullableWideString(null),
    ]),
    ...(spec.autoFilter
      ? [
          record(0x00a1, [
            ...u32(spec.autoFilter.r1 - 1),
            ...u32(spec.autoFilter.r2 - 1),
            ...u32(spec.autoFilter.c1 - 1),
            ...u32(spec.autoFilter.c2 - 1),
          ]),
          record(0x00a2),
        ]
      : []),
    record(0x0159, u32(spec.range.c2 - spec.range.c1 + 1)),
    record(0x015a),
    record(0x0201, [...u16(spec.stripes ? 0x04 : 0), ...nullableWideString(spec.styleName ?? null)]),
    record(0x0158),
  )
}

export function wsPropRecord(tabColor?: ColorSpec): Uint8Array {
  return record(0x0093, [
    0xc9,
    0x04,
    0x02,
    ...brtColor(tabColor ?? null),
    ...u32(0xffffffff),
    ...u32(0xffffffff),
    ...wideString(''),
  ])
}

export function sheetRels(entries: { id: string; type: string; target: string }[]): string {
  return (
    '<?xml version="1.0"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    entries
      .map(
        (entry) =>
          `<Relationship Id="${entry.id}" Type="${entry.type}" Target="${entry.target}"/>`,
      )
      .join('') +
    '</Relationships>'
  )
}

export type SheetSpec = {
  name: string
  hidden?: boolean
  records: Uint8Array[]
}

export type SharedStringSpec = string | { text: string; runs?: RichRunSpec[] }

export type XlsbBookOptions = {
  sheets: SheetSpec[]
  sharedStrings?: SharedStringSpec[]
  styles?: Uint8Array
  date1904?: boolean
  activeTab?: number
  parts?: Record<string, string | Uint8Array>
}

export function buildXlsbWorkbook(options: XlsbBookOptions): Uint8Array {
  const { sheets } = options
  const workbook = bytes(
    record(0x0083),
    record(0x0099, [...u32(options.date1904 ? 0x01 : 0), ...u32(0), ...wideString('ThisWorkbook')]),
    record(0x0087),
    record(0x009e, [
      ...[0, 0, 0, 0, 600, 0, options.activeTab ?? 0].flatMap((value) => u32(value)),
      0x78,
    ]),
    record(0x0088),
    record(0x008f),
    ...sheets.map((sheet, index) =>
      record(0x009c, [
        ...u32(sheet.hidden ? 1 : 0),
        ...u32(index + 1),
        ...nullableWideString(`rId${index + 1}`),
        ...wideString(sheet.name),
      ]),
    ),
    record(0x0090),
    record(0x0084),
  )
  const rels =
    '<?xml version="1.0"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    sheets
      .map(
        (_, index) =>
          `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.bin"/>`,
      )
      .join('') +
    '</Relationships>'
  const entries: { name: string; data: string | Uint8Array }[] = [
    {
      name: '[Content_Types].xml',
      data: '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    },
    { name: 'xl/workbook.bin', data: workbook },
    { name: 'xl/_rels/workbook.bin.rels', data: rels },
    ...sheets.map((sheet, index) => ({
      name: `xl/worksheets/sheet${index + 1}.bin`,
      data: bytes(record(0x0081), ...sheet.records, record(0x0082)),
    })),
  ]
  if (options.sharedStrings) {
    const strings = options.sharedStrings
    entries.push({
      name: 'xl/sharedStrings.bin',
      data: bytes(
        record(0x009f, [...u32(strings.length), ...u32(strings.length)]),
        ...strings.map((entry) => {
          const spec = typeof entry === 'string' ? { text: entry } : entry
          return record(0x0013, richString(spec.text, spec.runs))
        }),
        record(0x00a0),
      ),
    })
  }
  if (options.styles) entries.push({ name: 'xl/styles.bin', data: options.styles })
  for (const [name, data] of Object.entries(options.parts ?? {})) entries.push({ name, data })
  return buildZip(entries)
}
