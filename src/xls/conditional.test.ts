import { describe, expect, it, vi } from 'vitest'
import { conditionalStyle } from '../model/conditional'
import { cellKey } from '../model/types'
import { readWorkbook } from '../read'
import { BOOLERR, NUMBER, double, record, text, u16, u32 } from '../test/biff-builder'
import { buildXls } from '../test/xls-builder'
import {
  beginColorScale14,
  beginConditionalFormatting14,
  buildStyles,
  buildXlsbWorkbook,
  cfRule14Record,
  cfvo14Record,
  cellReal as xlsbCell,
  color14Record,
  endCfRule14,
  endColorScale14,
  endConditionalFormatting14,
  formulaArea,
  formulaFuncVar,
  rowRecord as xlsbRow,
} from '../test/xlsb-builder'
import { defaultPalette } from '../xlsx/theme'
import { readXls } from './read'

const FONT_BLOCK = 0x04000000
const BORDER_BLOCK = 0x10000000
const PATTERN_BLOCK = 0x20000000

type Formula = number[]

type StyleSpec = {
  font?: { bold?: boolean; italic?: boolean; color?: number }
  fill?: number
  fillPattern?: number
  fillBackground?: number
  fillForegroundExt?: [number, number, number]
  fillBackgroundExt?: [number, number, number]
  border?: { first: number; second: number }
  textColor?: [number, number, number]
  alignment?: {
    horizontal?: 'left' | 'center' | 'right'
    vertical?: 'top' | 'middle' | 'bottom'
  }
}

function conditionalFormatting(
  ranges: [number, number, number, number][],
  count = 1,
  nid = 0,
): Uint8Array {
  const first = ranges[0]!
  const payload = [
    ...u16(count),
    ...u16(nid << 1),
    ...u16(first[0]),
    ...u16(first[2]),
    ...u16(first[1]),
    ...u16(first[3]),
    ...u16(ranges.length),
    ...ranges.flatMap(([r1, c1, r2, c2]) => [
      ...u16(r1),
      ...u16(r2),
      ...u16(c1),
      ...u16(c2),
    ]),
  ]
  return record(0x01b0, payload)
}

function ruleRecord(options: {
  type: 1 | 2
  operator?: number
  formula1: Formula
  formula2?: Formula
  style?: StyleSpec
}): Uint8Array {
  const formula1 = options.formula1
  const formula2 = options.formula2 ?? []
  const style = options.style ?? {}
  let blockOptions = 0
  const blocks: number[] = []

  if (style.font) {
    blockOptions |= FONT_BLOCK
    const block = new Uint8Array(118)
    setU16(block, 68, style.font.italic ? 0x02 : 0)
    setU16(block, 72, style.font.bold ? 700 : 400)
    setU32(block, 80, style.font.color ?? 0xffffffff)
    blocks.push(...block)
  }
  if (style.border) {
    blockOptions |= BORDER_BLOCK
    const block = new Uint8Array(8)
    setU32(block, 0, style.border.first)
    setU32(block, 4, style.border.second)
    blocks.push(...block)
  }
  if (style.fill !== undefined) {
    blockOptions |= PATTERN_BLOCK
    blocks.push(...u32(1024 + (style.fill & 0x7f) * 65536))
  }

  return record(0x01b1, [
    options.type,
    options.operator ?? 0,
    ...u16(formula1.length),
    ...u16(formula2.length),
    ...u32(blockOptions),
    ...u16(0),
    ...blocks,
    ...formula1,
    ...formula2,
  ])
}

function setU16(target: Uint8Array, at: number, value: number): void {
  target[at] = value & 0xff
  target[at + 1] = (value >>> 8) & 0xff
}

function setU32(target: Uint8Array, at: number, value: number): void {
  target[at] = value & 0xff
  target[at + 1] = (value >>> 8) & 0xff
  target[at + 2] = (value >>> 16) & 0xff
  target[at + 3] = (value >>> 24) & 0xff
}

function ref8([r1, c1, r2, c2]: [number, number, number, number]): number[] {
  return [...u16(r1), ...u16(r2), ...u16(c1), ...u16(c2)]
}

function condFmt12(
  ranges: [number, number, number, number][],
  count = ranges.length,
): Uint8Array {
  const first = ranges[0]!
  return record(0x0879, [
    ...u16(0x0879),
    ...u16(1),
    ...ref8(first),
    ...u16(count),
    ...u16(1),
    ...ref8(first),
    ...u16(ranges.length),
    ...ranges.flatMap(ref8),
  ])
}

function cfEx12(range: [number, number, number, number]): Uint8Array {
  return record(0x087b, [
    ...u16(0x087b),
    ...u16(1),
    ...ref8(range),
    ...u32(1),
    ...u16(1),
  ])
}

function templateParams(bytes: number[] = []): number[] {
  const out = new Array<number>(16).fill(0)
  for (let index = 0; index < Math.min(16, bytes.length); index += 1) {
    out[index] = bytes[index]!
  }
  return out
}

function cfExNonCf12(
  range: [number, number, number, number],
  options: {
    nid?: number
    icf?: number
    cp?: number
    template: number
    priority?: number
    active?: boolean
    stopIfTrue?: boolean
    style?: StyleSpec
    params?: number[]
  },
): Uint8Array {
  const dxf = options.style ? dxf12(options.style) : []
  const flags =
    (options.active === false ? 0 : 0x01) | (options.stopIfTrue ? 0x02 : 0)
  return record(0x087b, [
    ...u16(0x087b),
    ...u16(1),
    ...ref8(range),
    ...u32(0),
    ...u16(options.nid ?? 0),
    ...u16(options.icf ?? 0),
    options.cp ?? 0,
    options.template,
    ...u16(options.priority ?? 1),
    flags,
    options.style ? 1 : 0,
    ...(options.style ? [...u32(dxf.length), ...dxf] : []),
    16,
    ...templateParams(options.params),
  ])
}

function filterBody(flags: number, count: number): number[] {
  return [...u16(4), 0, flags, ...u16(count)]
}

function dxf12(style: StyleSpec): number[] {
  const options = [0, 0, 0, 0, 0, 0]
  const setBit = (bit: number) => {
    options[bit >> 3] = (options[bit >> 3] ?? 0) | (1 << (bit & 7))
  }
  const blocks: number[] = []
  if (style.font) {
    setBit(26)
    const block = new Uint8Array(118)
    setU32(block, 68, style.font.italic ? 0x02 : 0)
    setU16(block, 72, style.font.bold ? 700 : 400)
    setU16(block, 74, 0xffff)
    block[76] = 0xff
    setU32(block, 80, style.font.color ?? -1)
    blocks.push(...block)
  }
  if (style.alignment) {
    setBit(27)
    const horizontal =
      style.alignment.horizontal === 'left'
        ? 1
        : style.alignment.horizontal === 'center'
          ? 2
          : style.alignment.horizontal === 'right'
            ? 3
            : 0
    const vertical =
      style.alignment.vertical === 'middle'
        ? 1
        : style.alignment.vertical === 'bottom'
          ? 2
          : 0
    blocks.push(horizontal | (vertical << 4), 0, 0, 0, 0, 0, 0, 0)
  }
  if (style.border) {
    setBit(28)
    blocks.push(...u32(style.border.first), ...u32(style.border.second))
  }
  if (style.fill !== undefined || style.fillPattern !== undefined) {
    setBit(29)
    const pattern = style.fillPattern ?? 1
    const foreground = style.fill ?? 0
    const background = style.fillBackground ?? 0
    blocks.push(...u32((pattern << 10) | (foreground << 16) | (background << 23)))
  }
  const extensions: number[][] = []
  const colorExtension = (type: number, rgb: [number, number, number]) => {
    const payload = [
      ...u16(2),
      ...u16(0),
      rgb[0],
      rgb[1],
      rgb[2],
      0xff,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]
    extensions.push([...u16(type), ...u16(4 + payload.length), ...payload])
  }
  if (style.textColor) colorExtension(0x000d, style.textColor)
  if (style.fillForegroundExt) colorExtension(0x0004, style.fillForegroundExt)
  if (style.fillBackgroundExt) colorExtension(0x0005, style.fillBackgroundExt)
  const extension: number[] = []
  if (extensions.length > 0) {
    extension.push(
      ...u16(0),
      ...u16(0xffff),
      ...u16(0),
      ...u16(extensions.length),
      ...extensions.flat(),
    )
  }
  return [...options, ...blocks, ...extension]
}

function cfRule12(options: {
  type: 1 | 2 | 3 | 4 | 5 | 6
  operator?: number
  formula1?: Formula
  formula2?: Formula
  priority?: number
  stopIfTrue?: boolean
  template?: number
  style?: StyleSpec
  body?: number[]
  templateParams?: number[]
  activeFormula?: Formula
}): Uint8Array {
  const formula1 = options.formula1 ?? []
  const formula2 = options.formula2 ?? []
  const active = options.activeFormula ?? []
  const style = options.style ? dxf12(options.style) : []
  const dxf =
    style.length > 0 ? [...u32(style.length), ...style] : [...u32(0), ...u16(0)]
  const template =
    options.template ??
    ({ 1: 0, 2: 1, 3: 2, 4: 3, 5: 5, 6: 4 }[options.type] ?? 0)
  return record(0x087a, [
    ...u16(0x087a),
    ...u16(0),
    ...new Array<number>(8).fill(0),
    options.type,
    options.operator ?? 0,
    ...u16(formula1.length),
    ...u16(formula2.length),
    ...dxf,
    ...formula1,
    ...formula2,
    ...u16(active.length),
    ...active,
    options.stopIfTrue ? 0x02 : 0,
    ...u16(options.priority ?? 1),
    ...u16(template),
    16,
    ...templateParams(options.templateParams),
    ...(options.body ?? []),
  ])
}

function cfvoNumber(type: number, value: number): number[] {
  return [type, ...u16(0), ...double(value)]
}

function cfvoChoice(type: 2 | 3): number[] {
  return [type, ...u16(0)]
}

function cfvoFormula(type: number, formula: Formula): number[] {
  return [type, ...u16(formula.length), ...formula]
}

function cfColor([red, green, blue]: [number, number, number]): number[] {
  return [...u32(2), red, green, blue, 0xff, ...double(0)]
}

function gradientBody(
  stops: number[][],
  colors: [number, number, number][],
): number[] {
  const count = stops.length
  return [
    0,
    0,
    0,
    count,
    count,
    0x03,
    ...stops.flatMap((stop, index) => [
      ...stop,
      ...double(count === 1 ? 0 : index / (count - 1)),
    ]),
    ...colors.flatMap((rgb, index) => [
      ...double(count === 1 ? 0 : index / (count - 1)),
      ...cfColor(rgb),
    ]),
  ]
}

function dataBarBody(options: {
  showValue?: boolean
  rightToLeft?: boolean
  minLength: number
  maxLength: number
  color: [number, number, number]
  stops: number[][]
}): number[] {
  const flags = (options.showValue === false ? 0 : 0x02) | (options.rightToLeft ? 0x01 : 0)
  return [
    0,
    0,
    0,
    flags,
    options.minLength,
    options.maxLength,
    ...cfColor(options.color),
    ...options.stops.flat(),
  ]
}

function iconSetBody(options: {
  iconSet: number
  showValue?: boolean
  reverse?: boolean
  stops: number[][]
}): number[] {
  const flags =
    (options.showValue === false ? 0x01 : 0) | (options.reverse ? 0x04 : 0)
  return [
    0,
    0,
    0,
    options.stops.length,
    options.iconSet,
    flags,
    ...options.stops.flatMap((stop) => [...stop, 1, 0, 0, 0, 0]),
  ]
}

const numberCell = (row: number, column: number, value: number) =>
  record(NUMBER, [...u16(row), ...u16(column), ...u16(0), ...double(value)])

const textCell = (row: number, column: number, value: string) =>
  record(0x0204, [...u16(row), ...u16(column), ...u16(0), ...text(value)])
const errorCell = (row: number, column: number, code: number) =>
  record(BOOLERR, [...u16(row), ...u16(column), ...u16(0), code, 1])
const dateSerial = (year: number, month: number, day: number) =>
  Math.round((Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000)

const tInt = (value: number): Formula => [0x1e, ...u16(value)]
const tStr = (value: string): Formula => [
  0x17,
  value.length,
  0,
  ...Array.from(value, (character) => character.charCodeAt(0) & 0xff),
]
const tRefAbs = (row: number, column: number): Formula => [
  0x44,
  ...u16(row),
  ...u16(column),
]
const tRefRel = (rowOffset: number, columnOffset: number): Formula => [
  0x6c,
  ...u16(rowOffset < 0 ? rowOffset + 65536 : rowOffset),
  ...u16(0xc000 | (columnOffset < 0 ? columnOffset + 256 : columnOffset)),
]
const tAreaAbs = (
  rowFirst: number,
  columnFirst: number,
  rowLast: number,
  columnLast: number,
): Formula => [
  0x25,
  ...u16(rowFirst),
  ...u16(rowLast),
  ...u16(columnFirst),
  ...u16(columnLast),
]
const tFuncVar = (id: number, argc: number): Formula => [0x22, argc, ...u16(id)]

async function readRecords(records: Uint8Array[]) {
  return readXls(buildXls([{ name: 'Sheet1', records }]))
}

function styleAt(
  sheet: Awaited<ReturnType<typeof readXls>>['sheets'][number],
  row: number,
  column: number,
) {
  return conditionalStyle(
    sheet.cells.get(cellKey(row, column)),
    sheet.conditional,
    row,
    column,
    sheet.cells,
  )
}

describe('legacy conditional formatting', () => {
  it('styles a legacy cell whose value passes its comparison rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 3),
      numberCell(1, 0, 7),
      conditionalFormatting([[0, 0, 1, 0]]),
      ruleRecord({ type: 1, operator: 5, formula1: tInt(5), style: { fill: 45 } }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)).toBeNull()
    expect(styleAt(sheet, 2, 1)).toMatchObject({ fill: defaultPalette()[45] })
  })

  it('draws a pattern fill from a legacy conditional rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 10),
      numberCell(1, 0, 5),
      condFmt12([[0, 0, 1, 0]]),
      cfRule12({
        type: 1,
        operator: 5,
        formula1: tInt(6),
        style: {
          fillPattern: 9,
          fill: 10,
          fillBackground: 11,
          fillForegroundExt: [255, 0, 0],
          fillBackgroundExt: [0, 0, 255],
        },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)).toMatchObject({
      fill: 'rgb(0, 0, 255)',
      fillPattern: {
        kind: 'darkGrid',
        foreground: 'rgb(255, 0, 0)',
        background: 'rgb(0, 0, 255)',
      },
    })
    expect(styleAt(sheet, 2, 1)).toBeNull()
  })

  it('compares a legacy cell between two bounds', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 3),
      numberCell(1, 0, 7),
      conditionalFormatting([[0, 0, 1, 0]]),
      ruleRecord({
        type: 1,
        operator: 1,
        formula1: tInt(1),
        formula2: tInt(5),
        style: { fill: 31 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[31] })
    expect(styleAt(sheet, 2, 1)).toBeNull()
  })

  it("reads a legacy conditional rule's text comparison", async () => {
    const workbook = await readRecords([
      textCell(0, 1, 'Grain'),
      textCell(1, 1, 'Other'),
      conditionalFormatting([[0, 1, 1, 1]]),
      ruleRecord({
        type: 1,
        operator: 3,
        formula1: tStr('grain'),
        style: { fill: 43 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 2)).toMatchObject({ fill: defaultPalette()[43] })
    expect(styleAt(sheet, 2, 2)).toBeNull()
  })

  it("resolves a legacy conditional rule's cell reference", async () => {
    const workbook = await readRecords([
      numberCell(0, 1, 5),
      numberCell(1, 1, 4),
      numberCell(0, 2, 5),
      conditionalFormatting([[0, 1, 1, 1]]),
      ruleRecord({
        type: 1,
        operator: 3,
        formula1: tRefAbs(0, 2),
        style: { fill: 31 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 2)).toMatchObject({ fill: defaultPalette()[31] })
    expect(styleAt(sheet, 2, 2)).toBeNull()
  })

  it('styles a legacy cell whose formula is true', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 3),
      numberCell(1, 0, 7),
      conditionalFormatting([[0, 0, 1, 0]]),
      ruleRecord({
        type: 2,
        formula1: [...tRefRel(0, 0), ...tInt(5), 0x0d],
        style: { fill: 56 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)).toBeNull()
    expect(styleAt(sheet, 2, 1)).toMatchObject({ fill: defaultPalette()[56] })
  })

  it('draws the fill, font and border a legacy rule carries', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 1),
      conditionalFormatting([[0, 0, 0, 0]]),
      ruleRecord({
        type: 1,
        operator: 5,
        formula1: tInt(0),
        style: {
          font: { bold: true, italic: true, color: 20 },
          fill: 45,
          border: { first: 0x1100, second: 56 | (56 << 7) },
        },
      }),
    ])
    const sheet = workbook.sheets[0]
    const palette = defaultPalette()

    expect(styleAt(sheet, 1, 1)).toMatchObject({
      bold: true,
      italic: true,
      color: palette[20],
      fill: palette[45],
      border: {
        top: { color: palette[56], width: 1 },
        bottom: { color: palette[56], width: 1 },
      },
    })
    expect(styleAt(sheet, 1, 1)?.border).not.toHaveProperty('left')
    expect(styleAt(sheet, 1, 1)?.border).not.toHaveProperty('right')
  })

  it('ignores a legacy conditional rule it cannot read', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 1),
      conditionalFormatting([[0, 0, 0, 0]], 3),
      ruleRecord({ type: 2, formula1: [0x18], style: { fill: 56 } }),
      ruleRecord({ type: 1, operator: 5, formula1: [], style: { fill: 56 } }),
      record(0x01b1, [1, 0]),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('1')
  })

  it('styles a legacy cell from an extended comparison rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 3),
      numberCell(1, 0, 7),
      condFmt12([[0, 0, 1, 0]]),
      cfRule12({
        type: 1,
        operator: 5,
        formula1: tInt(5),
        priority: 3,
        style: {
          font: { bold: true, italic: true, color: 20 },
          fill: 45,
          border: { first: 0x1100, second: 56 | (56 << 7) },
          alignment: { horizontal: 'center', vertical: 'middle' },
        },
      }),
    ])
    const sheet = workbook.sheets[0]
    const palette = defaultPalette()

    expect(styleAt(sheet, 1, 1)).toBeNull()
    expect(styleAt(sheet, 2, 1)).toMatchObject({
      fill: palette[45],
      bold: true,
      italic: true,
      color: palette[20],
      align: 'center',
      valign: 'middle',
      border: {
        top: { color: palette[56], width: 1 },
        bottom: { color: palette[56], width: 1 },
      },
    })
    expect(sheet.conditional[0]?.priority).toBe(3)
  })

  it('styles a legacy cell from an extended formula rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 3),
      numberCell(1, 0, 7),
      cfEx12([0, 0, 1, 0]),
      cfRule12({
        type: 2,
        formula1: [...tRefRel(0, 0), ...tInt(5), 0x0d],
        priority: 1,
        style: {
          font: { bold: true, italic: true, color: 20 },
          textColor: [0, 0, 255],
        },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)).toBeNull()
    expect(styleAt(sheet, 2, 1)).toMatchObject({
      bold: true,
      italic: true,
      color: 'rgb(0, 0, 255)',
    })
  })

  it('draws a legacy colour scale from an extended rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 0),
      numberCell(1, 0, 50),
      numberCell(2, 0, 100),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 3,
        body: gradientBody(
          [cfvoChoice(2), cfvoNumber(4, 50), cfvoChoice(3)],
          [
            [255, 255, 255],
            [255, 255, 0],
            [255, 0, 0],
          ],
        ),
      }),
    ])
    const sheet = workbook.sheets[0]
    const test = sheet.conditional[0]?.test

    expect(test?.kind).toBe('scale')
    if (!test || test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([0, 50, 100])
    expect(test.stops.map((stop) => stop.color)).toEqual([
      'rgb(255, 255, 255)',
      'rgb(255, 255, 0)',
      'rgb(255, 0, 0)',
    ])
    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: 'rgb(255, 255, 255)' })
    expect(styleAt(sheet, 2, 1)).toMatchObject({ fill: 'rgb(255, 255, 0)' })
    expect(styleAt(sheet, 3, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('draws a legacy data bar from an extended rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 0),
      numberCell(1, 0, 50),
      numberCell(2, 0, 100),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 4,
        body: dataBarBody({
          showValue: true,
          minLength: 5,
          maxLength: 95,
          color: [0, 112, 192],
          stops: [cfvoChoice(2), cfvoChoice(3)],
        }),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)?.bar).toEqual({
      width: 5,
      color: 'rgb(0, 112, 192)',
      showValue: true,
    })
    expect(styleAt(sheet, 2, 1)?.bar).toEqual({
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: true,
    })
    expect(styleAt(sheet, 3, 1)?.bar).toEqual({
      width: 95,
      color: 'rgb(0, 112, 192)',
      showValue: true,
    })
  })

  it('draws a legacy extended data bar from the right when the file directs it', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 0),
      numberCell(1, 0, 50),
      numberCell(2, 0, 100),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 4,
        body: dataBarBody({
          showValue: true,
          rightToLeft: true,
          minLength: 0,
          maxLength: 100,
          color: [0, 112, 192],
          stops: [cfvoChoice(2), cfvoChoice(3)],
        }),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 2, 1)?.bar).toEqual({
      left: 50,
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: true,
    })
    expect(sheet.conditional[0]?.test).toMatchObject({ direction: 'rightToLeft' })
  })

  it('keeps a legacy extended data bar from the left when no direction is set', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 0),
      numberCell(1, 0, 50),
      numberCell(2, 0, 100),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 4,
        body: dataBarBody({
          showValue: true,
          minLength: 0,
          maxLength: 100,
          color: [0, 112, 192],
          stops: [cfvoChoice(2), cfvoChoice(3)],
        }),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 2, 1)?.bar).toEqual({
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: true,
    })
    expect(sheet.conditional[0]?.test).not.toHaveProperty('direction')
  })

  it('draws a legacy icon set from an extended rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 10),
      numberCell(1, 0, 50),
      numberCell(2, 0, 90),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 6,
        body: iconSetBody({
          iconSet: 3,
          showValue: false,
          reverse: true,
          stops: [cfvoNumber(4, 0), cfvoNumber(1, 40), cfvoNumber(1, 80)],
        }),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0]?.test).toMatchObject({
      kind: 'iconSet',
      iconSet: '3TrafficLights1',
      showValue: false,
      reverse: true,
    })
    expect(styleAt(sheet, 1, 1)?.icon).toMatchObject({
      band: 2,
      glyph: '●',
      color: 'rgb(0, 176, 80)',
      showValue: false,
    })
    expect(styleAt(sheet, 2, 1)?.icon).toMatchObject({
      band: 1,
      glyph: '●',
      color: 'rgb(255, 192, 0)',
      showValue: false,
    })
    expect(styleAt(sheet, 3, 1)?.icon).toMatchObject({
      band: 0,
      glyph: '●',
      color: 'rgb(207, 0, 0)',
      showValue: false,
    })
  })

  it("reads a legacy extended rule's threshold formula", async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 10),
      numberCell(0, 1, 10),
      numberCell(1, 1, 50),
      numberCell(2, 1, 90),
      condFmt12([[0, 1, 2, 1]]),
      cfRule12({
        type: 6,
        body: iconSetBody({
          iconSet: 7,
          showValue: true,
          stops: [
            cfvoNumber(4, 0),
            cfvoFormula(4, [...tRefAbs(0, 0), ...tInt(5), 0x05]),
            cfvoNumber(1, 80),
          ],
        }),
      }),
    ])
    const sheet = workbook.sheets[0]
    const test = sheet.conditional[0]?.test

    expect(test?.kind).toBe('iconSet')
    if (!test || test.kind !== 'iconSet') return
    expect(test.thresholds[0]).toBe(50)
    expect(test.thresholds[1]).toBe(80)
    expect(styleAt(sheet, 2, 2)?.icon?.band).toBe(1)
    expect(styleAt(sheet, 3, 2)?.icon?.band).toBe(2)
  })

  it('ignores a legacy extended rule it cannot read', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 1),
      condFmt12([[0, 0, 0, 0]], 3),
      cfRule12({ type: 2, formula1: [0x18] }),
      cfRule12({ type: 4, body: [0, 0, 0, 0] }),
      cfRule12({
        type: 6,
        body: iconSetBody({
          iconSet: 99,
          stops: [cfvoNumber(4, 0), cfvoNumber(1, 40), cfvoNumber(1, 80)],
        }),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('1')
  })

  it('orders extended rules and honours a stopping rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 5),
      condFmt12([[0, 0, 0, 0]], 2),
      cfRule12({
        type: 1,
        operator: 5,
        formula1: tInt(0),
        priority: 2,
        style: { fill: 45 },
      }),
      cfRule12({
        type: 1,
        operator: 5,
        formula1: tInt(0),
        priority: 1,
        stopIfTrue: true,
        style: { fill: 31 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional.map((rule) => rule.priority)).toEqual([1, 2])
    expect(sheet.conditional[0]?.stopIfTrue).toBe(true)
    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[31] })
  })

  it('reads threshold ranges from legacy and binary extended rules', async () => {
    const legacy = await readRecords([
      numberCell(0, 0, 10),
      numberCell(1, 0, 20),
      numberCell(2, 0, 30),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 3,
        body: gradientBody(
          [
            cfvoChoice(2),
            cfvoFormula(1, [...tAreaAbs(0, 0, 2, 0), ...tFuncVar(0x0005, 1)]),
            cfvoChoice(3),
          ],
          [
            [255, 255, 255],
            [255, 255, 0],
            [255, 0, 0],
          ],
        ),
      }),
    ])
    const legacyTest = legacy.sheets[0].conditional[0]?.test
    expect(legacyTest).toMatchObject({ kind: 'scale' })
    if (!legacyTest || legacyTest.kind !== 'scale') return
    expect(legacyTest.stops.map((stop) => stop.at)).toEqual([10, 20, 30])

    const binary = await readWorkbook(
      buildXlsbWorkbook({
        styles: buildStyles({ dxfs: [] }),
        sheets: [
          {
            name: 'Rules',
            records: [
              xlsbRow(1),
              xlsbCell(1, 10),
              xlsbRow(2),
              xlsbCell(1, 20),
              xlsbRow(3),
              xlsbCell(1, 30),
              beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
              cfRule14Record({ type: 3, template: 2, dxfId: 0xffffffff }),
              beginColorScale14(),
              cfvo14Record(2),
              cfvo14Record(1, 0, [
                ...formulaArea(1, 1, 3, 1),
                ...formulaFuncVar(0x0005, 1),
              ]),
              cfvo14Record(3),
              color14Record([255, 255, 255]),
              color14Record([255, 255, 0]),
              color14Record([255, 0, 0]),
              endColorScale14(),
              endCfRule14(),
              endConditionalFormatting14(),
            ],
          },
        ],
      }),
    )
    const binaryTest = binary.sheets[0].conditional[0]?.test
    expect(binaryTest).toMatchObject({ kind: 'scale' })
    if (!binaryTest || binaryTest.kind !== 'scale') return
    expect(binaryTest.stops.map((stop) => stop.at)).toEqual([10, 20, 30])
  })

  it('applies a legacy extended text rule', async () => {
    const workbook = await readRecords([
      textCell(0, 0, 'Grain'),
      textCell(1, 0, 'Other'),
      textCell(0, 1, 'Grain'),
      textCell(1, 1, 'Other'),
      conditionalFormatting([[0, 0, 1, 0]]),
      ruleRecord({ type: 2, formula1: tStr('Grain'), style: { fill: 45 } }),
      cfExNonCf12([0, 0, 1, 0], {
        template: 8,
        priority: 1,
        style: { fill: 56 },
        params: [0],
      }),
      condFmt12([[0, 1, 1, 1]]),
      cfRule12({
        type: 2,
        template: 8,
        formula1: tStr('Gra'),
        templateParams: [2],
        priority: 2,
        style: { fill: 31 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0]?.test).toEqual({
      kind: 'text',
      mode: 'contains',
      text: 'Grain',
    })
    expect(sheet.conditional[1]?.test).toEqual({
      kind: 'text',
      mode: 'beginsWith',
      text: 'Gra',
    })
    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[56] })
    expect(styleAt(sheet, 2, 1)).toBeNull()
    expect(styleAt(sheet, 1, 2)).toMatchObject({ fill: defaultPalette()[31] })
    expect(styleAt(sheet, 2, 2)).toBeNull()
  })

  it('applies a legacy extended top or bottom filter', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 1),
      numberCell(1, 0, 2),
      numberCell(2, 0, 3),
      numberCell(3, 0, 4),
      numberCell(0, 1, 1),
      numberCell(1, 1, 2),
      numberCell(2, 1, 3),
      numberCell(3, 1, 4),
      condFmt12([[0, 0, 3, 0]]),
      cfRule12({
        type: 5,
        template: 5,
        priority: 1,
        style: { fill: 45 },
        body: filterBody(1, 2),
      }),
      conditionalFormatting([[0, 1, 3, 1]]),
      ruleRecord({ type: 2, formula1: tInt(0) }),
      cfExNonCf12([0, 1, 3, 1], {
        template: 5,
        priority: 2,
        style: { fill: 56 },
        params: [0, 2, 0],
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0]?.test).toMatchObject({
      kind: 'rank',
      mode: 'top',
      count: 2,
      percent: false,
    })
    expect(sheet.conditional[1]?.test).toMatchObject({
      kind: 'rank',
      mode: 'bottom',
      count: 2,
      percent: false,
    })
    expect(styleAt(sheet, 1, 1)).toBeNull()
    expect(styleAt(sheet, 2, 1)).toBeNull()
    expect(styleAt(sheet, 3, 1)).toMatchObject({ fill: defaultPalette()[45] })
    expect(styleAt(sheet, 4, 1)).toMatchObject({ fill: defaultPalette()[45] })
    expect(styleAt(sheet, 1, 2)).toMatchObject({ fill: defaultPalette()[56] })
    expect(styleAt(sheet, 2, 2)).toMatchObject({ fill: defaultPalette()[56] })
    expect(styleAt(sheet, 3, 2)).toBeNull()
    expect(styleAt(sheet, 4, 2)).toBeNull()
  })

  it('applies a legacy extended average or duplicate rule', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 1),
      numberCell(1, 0, 2),
      numberCell(2, 0, 3),
      numberCell(3, 0, 4),
      numberCell(0, 1, 5),
      numberCell(1, 1, 5),
      numberCell(2, 1, 7),
      numberCell(3, 1, 8),
      numberCell(0, 2, 1),
      numberCell(1, 2, 1),
      numberCell(2, 2, 2),
      conditionalFormatting([[0, 0, 3, 0]]),
      ruleRecord({ type: 2, formula1: tInt(0) }),
      cfExNonCf12([0, 0, 3, 0], {
        template: 0x1a,
        priority: 1,
        style: { fill: 45 },
        params: [0],
      }),
      condFmt12([[0, 1, 3, 1]]),
      cfRule12({ type: 2, template: 0x1b, priority: 2, style: { fill: 31 } }),
      condFmt12([[0, 2, 2, 2]]),
      cfRule12({ type: 2, template: 0x07, priority: 3, style: { fill: 43 } }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0]?.test).toMatchObject({
      kind: 'average',
      mode: 'below',
      stdDev: 0,
    })
    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[45] })
    expect(styleAt(sheet, 2, 1)).toMatchObject({ fill: defaultPalette()[45] })
    expect(styleAt(sheet, 3, 1)).toBeNull()
    expect(styleAt(sheet, 4, 1)).toBeNull()
    expect(styleAt(sheet, 1, 2)).toMatchObject({ fill: defaultPalette()[31] })
    expect(styleAt(sheet, 2, 2)).toMatchObject({ fill: defaultPalette()[31] })
    expect(styleAt(sheet, 3, 2)).toBeNull()
    expect(styleAt(sheet, 1, 3)).toBeNull()
    expect(styleAt(sheet, 2, 3)).toBeNull()
    expect(styleAt(sheet, 3, 3)).toMatchObject({ fill: defaultPalette()[43] })
  })

  it('applies a legacy extended blank or error rule', async () => {
    const workbook = await readRecords([
      numberCell(1, 0, 5),
      textCell(1, 1, 'x'),
      errorCell(0, 2, 7),
      numberCell(1, 2, 5),
      errorCell(0, 3, 7),
      textCell(1, 3, 'x'),
      conditionalFormatting([[0, 0, 1, 0]]),
      ruleRecord({ type: 2, formula1: tInt(0) }),
      cfExNonCf12([0, 0, 1, 0], {
        template: 0x09,
        priority: 1,
        style: { fill: 45 },
      }),
      condFmt12([[0, 1, 1, 1]]),
      cfRule12({ type: 2, template: 0x0a, priority: 2, style: { fill: 56 } }),
      condFmt12([[0, 2, 1, 2]]),
      cfRule12({ type: 2, template: 0x0b, priority: 3, style: { fill: 31 } }),
      condFmt12([[0, 3, 1, 3]]),
      cfRule12({ type: 2, template: 0x0c, priority: 4, style: { fill: 43 } }),
    ])
    const sheet = workbook.sheets[0]

    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[45] })
    expect(styleAt(sheet, 2, 1)).toBeNull()
    expect(styleAt(sheet, 1, 2)).toBeNull()
    expect(styleAt(sheet, 2, 2)).toMatchObject({ fill: defaultPalette()[56] })
    expect(styleAt(sheet, 1, 3)).toMatchObject({ fill: defaultPalette()[31] })
    expect(styleAt(sheet, 2, 3)).toBeNull()
    expect(styleAt(sheet, 1, 4)).toBeNull()
    expect(styleAt(sheet, 2, 4)).toMatchObject({ fill: defaultPalette()[43] })
  })

  it('applies a legacy extended date rule', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 15, 12))
    try {
      const workbook = await readRecords([
        numberCell(0, 0, dateSerial(2026, 1, 10)),
        numberCell(1, 0, dateSerial(2025, 12, 20)),
        numberCell(0, 1, dateSerial(2026, 1, 15)),
        numberCell(1, 1, dateSerial(2026, 1, 10)),
        conditionalFormatting([[0, 0, 1, 0]]),
        ruleRecord({ type: 2, formula1: tInt(0) }),
        cfExNonCf12([0, 0, 1, 0], {
          template: 0x18,
          priority: 1,
          style: { fill: 45 },
          params: [9],
        }),
        condFmt12([[0, 1, 1, 1]]),
        cfRule12({ type: 2, template: 0x0f, priority: 2, style: { fill: 31 } }),
      ])
      const sheet = workbook.sheets[0]

      expect(sheet.conditional[0]?.test).toMatchObject({
        kind: 'timePeriod',
        period: 'thisMonth',
      })
      expect(sheet.conditional[1]?.test).toMatchObject({
        kind: 'timePeriod',
        period: 'today',
      })
      expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[45] })
      expect(styleAt(sheet, 2, 1)).toBeNull()
      expect(styleAt(sheet, 1, 2)).toMatchObject({ fill: defaultPalette()[31] })
      expect(styleAt(sheet, 2, 2)).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it("applies a legacy rule extension's format priority and stop flag", async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 5),
      conditionalFormatting([[0, 0, 0, 0]], 2),
      ruleRecord({ type: 2, formula1: tInt(1), style: { fill: 45 } }),
      ruleRecord({ type: 2, formula1: tInt(1), style: { fill: 31 } }),
      cfExNonCf12([0, 0, 0, 0], {
        icf: 0,
        template: 1,
        priority: 1,
        stopIfTrue: true,
        style: { fill: 56 },
      }),
      cfExNonCf12([0, 0, 0, 0], {
        icf: 1,
        template: 1,
        priority: 2,
        style: { font: { bold: true }, fill: 31 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional.map((rule) => rule.priority)).toEqual([1, 2])
    expect(sheet.conditional[0]?.stopIfTrue).toBe(true)
    expect(sheet.conditional[1]?.stopIfTrue).toBe(false)
    expect(sheet.conditional[0]?.style).toMatchObject({ fill: defaultPalette()[56] })
    expect(sheet.conditional[1]?.style).toMatchObject({
      fill: defaultPalette()[31],
      bold: true,
    })
    expect(styleAt(sheet, 1, 1)).toMatchObject({ fill: defaultPalette()[56] })
    expect(styleAt(sheet, 1, 1)?.bold).toBeUndefined()
  })

  it('leaves an inactive legacy rule out', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 5),
      conditionalFormatting([[0, 0, 0, 0]]),
      ruleRecord({ type: 2, formula1: tInt(1), style: { fill: 45 } }),
      cfExNonCf12([0, 0, 0, 0], {
        template: 1,
        active: false,
        style: { fill: 56 },
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(styleAt(sheet, 1, 1)).toBeNull()
  })

  it('applies a legacy visual rule only where its condition formula is true', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 0),
      numberCell(1, 0, 10),
      numberCell(2, 0, 20),
      condFmt12([[0, 0, 2, 0]]),
      cfRule12({
        type: 3,
        activeFormula: [...tRefRel(0, 0), ...tInt(5), 0x0d],
        body: gradientBody(
          [cfvoChoice(2), cfvoChoice(3)],
          [
            [255, 255, 255],
            [255, 0, 0],
          ],
        ),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0]?.active).toBeDefined()
    expect(styleAt(sheet, 1, 1)).toBeNull()
    expect(styleAt(sheet, 2, 1)).toMatchObject({ fill: 'rgb(255, 128, 128)' })
    expect(styleAt(sheet, 3, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('ignores a legacy extended rule it cannot read when an extension or template is malformed', async () => {
    const workbook = await readRecords([
      numberCell(0, 0, 5),
      numberCell(0, 1, 1),
      conditionalFormatting([[0, 0, 0, 0]]),
      ruleRecord({ type: 2, formula1: tInt(1), style: { fill: 45 } }),
      cfExNonCf12([0, 0, 0, 0], { template: 99, style: { fill: 56 } }),
      condFmt12([[0, 1, 0, 1]], 4),
      cfRule12({
        type: 2,
        template: 8,
        formula1: tStr('x'),
        templateParams: [9],
        priority: 1,
        style: { fill: 45 },
      }),
      cfRule12({
        type: 2,
        template: 0x19,
        templateParams: [3],
        priority: 2,
        style: { fill: 45 },
      }),
      cfRule12({
        type: 5,
        template: 5,
        priority: 3,
        style: { fill: 45 },
        body: filterBody(1, 0),
      }),
      cfRule12({
        type: 3,
        priority: 4,
        activeFormula: [0x18],
        body: gradientBody(
          [cfvoChoice(2), cfvoChoice(3)],
          [
            [255, 255, 255],
            [255, 0, 0],
          ],
        ),
      }),
    ])
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('5')
  })
})
