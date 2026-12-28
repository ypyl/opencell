import { describe, expect, it, vi } from 'vitest'
import { readWorkbook } from '../read'
import { conditionalStyle } from '../model/conditional'
import { cellKey } from '../model/types'
import {
  beginColorScale,
  beginColorScale14,
  beginConditionalFormatting,
  beginConditionalFormatting14,
  beginDataBar,
  beginDataBar14,
  beginIconSet,
  beginIconSet14,
  buildStyles,
  buildXlsbWorkbook,
  cellError,
  cellReal,
  cellText,
  cfIconRecord,
  cfRule14Record,
  cfRuleExtRecord,
  cfRuleRecord,
  cfvo14Record,
  cfvoRecord,
  color14Record,
  colorRecord,
  endCfRule,
  endCfRule14,
  endColorScale,
  endColorScale14,
  endConditionalFormatting,
  endConditionalFormatting14,
  endDataBar,
  endDataBar14,
  endIconSet,
  endIconSet14,
  formulaFunc,
  formulaFuncVar,
  formulaInt,
  formulaNum,
  formulaRef,
  record,
  rowRecord,
  u32,
} from '../test/xlsb-builder'
import type { DxfSpec } from '../test/xlsb-builder'

const BEGIN_SHEET_DATA = record(0x0091)
const END_SHEET_DATA = record(0x0092)

const dateSerial = (year: number, month: number, day: number) =>
  Math.round((Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000)

function book(rows: Uint8Array[], rules: Uint8Array[], dxfs: DxfSpec[] | undefined) {
  return buildXlsbWorkbook({
    styles: buildStyles({ dxfs }),
    sheets: [
      {
        name: 'Rules',
        records: [BEGIN_SHEET_DATA, ...rows, END_SHEET_DATA, ...rules],
      },
    ],
  })
}

function x14Cfvo(type: number, value = 0, formula?: number[]) {
  return { type, value, formula }
}

function x14IconRules(options: {
  set?: number
  showValue?: boolean
  reverse?: boolean
  custom?: boolean
  cfvos: ReturnType<typeof x14Cfvo>[]
  icons?: [number, number][]
}) {
  return [
    beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
    cfRule14Record({ type: 6, template: 4, dxfId: 0xffffffff }),
    beginIconSet14(
      options.set ?? 0,
      options.showValue ?? true,
      options.reverse ?? false,
      options.custom ?? true,
    ),
    ...options.cfvos.map((cfvo) => cfvo14Record(cfvo.type, cfvo.value, cfvo.formula)),
    ...(options.icons ?? []).map(([set, index]) => cfIconRecord(set, index)),
    endIconSet14(),
    endCfRule14(),
    endConditionalFormatting14(),
  ]
}

const x14Rows = [
  rowRecord(1),
  cellReal(1, 10),
  rowRecord(2),
  cellReal(1, 50),
  rowRecord(3),
  cellReal(1, 90),
]

describe('conditional formatting in a binary workbook', () => {
  it('styles a binary cell whose value passes its conditional rule', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 20), rowRecord(2), cellReal(1, 5)],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 1,
          template: 0,
          dxfId: 0,
          param: 5,
          formulas: [formulaInt(10)],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0], align: 'center', valign: 'middle', border: { bottom: { style: 1, color: [0, 0, 255] } } }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.style).toMatchObject({
      fill: 'rgb(255, 0, 0)',
      align: 'center',
      valign: 'middle',
      border: { bottom: { color: 'rgb(0, 0, 255)', width: 1 } },
    })
    expect(rule.test).toMatchObject({ kind: 'compare', operator: 'greaterThan', value: 10 })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('draws a pattern fill from a binary conditional rule', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 20), rowRecord(2), cellReal(1, 5)],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 1,
          template: 0,
          dxfId: 0,
          param: 5,
          formulas: [formulaInt(10)],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fillPattern: 9, fillForeground: [255, 0, 0], fillBackground: [0, 0, 255] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.style.fill).toBe('rgb(0, 0, 255)')
    expect(rule.style.fillPattern).toEqual({
      kind: 'darkGrid',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 0, 255)',
    })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1),
    ).toMatchObject({
      fill: 'rgb(0, 0, 255)',
      fillPattern: {
        kind: 'darkGrid',
        foreground: 'rgb(255, 0, 0)',
        background: 'rgb(0, 0, 255)',
      },
    })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('styles a binary cell whose text contains the rule text', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellText(1, 'Invoice overdue'),
        rowRecord(2),
        cellText(1, 'Paid'),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 2,
          template: 8,
          dxfId: 0,
          param: 0,
          strParam: 'overdue',
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 255, 0], textColor: [0, 0, 255], bold: true, italic: true }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({ kind: 'text', mode: 'contains', text: 'overdue' })
    expect(rule.style).toMatchObject({
      fill: 'rgb(255, 255, 0)',
      color: 'rgb(0, 0, 255)',
      bold: true,
      italic: true,
    })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1),
    ).toMatchObject({ fill: 'rgb(255, 255, 0)', color: 'rgb(0, 0, 255)', bold: true, italic: true })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('excludes text in a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellText(1, 'Invoice overdue'),
        rowRecord(2),
        cellText(1, 'Paid'),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 2,
          template: 8,
          dxfId: 0,
          param: 1,
          strParam: 'overdue',
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 255, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({ kind: 'text', mode: 'notContains', text: 'overdue' })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({
      fill: 'rgb(255, 255, 0)',
    })
  })

  it('shades a binary range with a colour scale', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 5), rowRecord(2), cellReal(1, 20)],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 3, template: 2, dxfId: 0xffffffff }),
        beginColorScale(),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([255, 255, 255]),
        colorRecord([255, 0, 0]),
        endColorScale(),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const test = sheet.conditional[0]?.test

    expect(test?.kind).toBe('scale')
    if (!test || test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([5, 20])
    expect(test.stops.map((stop) => stop.color)).toEqual(['rgb(255, 255, 255)', 'rgb(255, 0, 0)'])
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('ignores a binary conditional rule it cannot read', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 20)],
      [
        beginConditionalFormatting([{ r1: 1, r2: 1, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 1,
          template: 0,
          dxfId: 0,
          param: 5,
          formulas: [[0x22, 0, 0]],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('20')
  })

  it('highlights cells with rules from a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 1),
        cellReal(2, 1),
        cellText(3, 'x'),
        cellText(4, 'ok'),
        rowRecord(2),
        cellReal(1, 2),
        cellReal(2, 2),
        cellText(3, 'y'),
        rowRecord(3),
        cellReal(1, 3),
        cellReal(2, 3),
        cellText(3, 'x'),
        cellError(4, 0x07),
        rowRecord(4),
        cellReal(1, 4),
        cellReal(2, 10),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 4, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 5, template: 5, dxfId: 0, param: 2 }),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting([{ r1: 1, r2: 4, c1: 2, c2: 2 }]),
        cfRuleRecord({ type: 2, template: 0x1a, dxfId: 0, param: 0 }),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 3, c2: 3 }]),
        cfRuleRecord({ type: 2, template: 0x1b, dxfId: 0 }),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 4, c2: 4 }]),
        cfRuleRecord({ type: 2, template: 0x09, dxfId: 0 }),
        endCfRule(),
        cfRuleRecord({ type: 2, template: 0x0b, dxfId: 0 }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rules = sheet.conditional

    expect(rules[0].test).toMatchObject({
      kind: 'rank',
      mode: 'top',
      count: 2,
      percent: false,
      cutoff: 3,
    })
    expect(rules[1].test).toMatchObject({
      kind: 'average',
      mode: 'below',
      stdDev: 0,
      threshold: 4,
      inclusive: false,
    })
    expect(rules[2].test).toMatchObject({ kind: 'duplicate', unique: false })
    expect(rules[3].test).toMatchObject({ kind: 'blank', errors: false, negate: false })
    expect(rules[4].test).toMatchObject({ kind: 'blank', errors: true, negate: false })

    const fillAt = (row: number, column: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, column)),
        sheet.conditional,
        row,
        column,
      )?.fill

    expect(fillAt(3, 1)).toBe('rgb(255, 0, 0)')
    expect(fillAt(4, 1)).toBe('rgb(255, 0, 0)')
    expect(fillAt(2, 1)).toBeUndefined()
    expect(fillAt(1, 2)).toBe('rgb(255, 0, 0)')
    expect(fillAt(4, 2)).toBeUndefined()
    expect(fillAt(1, 3)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3, 3)).toBe('rgb(255, 0, 0)')
    expect(fillAt(2, 3)).toBeUndefined()
    expect(fillAt(2, 4)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3, 4)).toBe('rgb(255, 0, 0)')
    expect(fillAt(1, 4)).toBeUndefined()
  })

  it('reads a bottom percentage rank rule from a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 1),
        rowRecord(2),
        cellReal(1, 2),
        rowRecord(3),
        cellReal(1, 3),
        rowRecord(4),
        cellReal(1, 4),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 4, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 5, template: 5, dxfId: 0, param: 25, flags: 0x18 }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional[0].test).toEqual({
      kind: 'rank',
      mode: 'bottom',
      count: 25,
      percent: true,
      cutoff: 1,
    })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('draws a data bar from a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar(5, 95, false),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([0, 112, 192]),
        endDataBar(),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({
      kind: 'dataBar',
      low: 0,
      high: 100,
      color: 'rgb(0, 112, 192)',
      showValue: false,
      minLength: 5,
      maxLength: 95,
    })
    const barAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.bar
    expect(barAt(1)).toEqual({ width: 5, color: 'rgb(0, 112, 192)', showValue: false })
    expect(barAt(2)).toEqual({ width: 50, color: 'rgb(0, 112, 192)', showValue: false })
    expect(barAt(3)).toEqual({ width: 95, color: 'rgb(0, 112, 192)', showValue: false })
  })

  it('draws an icon set from a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 10),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 90),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 6, template: 4, dxfId: 0xffffffff }),
        beginIconSet(3, false, true),
        cfvoRecord(4, 0),
        cfvoRecord(4, 33),
        cfvoRecord(4, 67),
        endIconSet(),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({
      kind: 'iconSet',
      iconSet: '3TrafficLights1',
      showValue: false,
      reverse: true,
    })
    if (test.kind !== 'iconSet') return
    expect(test.thresholds[0]).toBeCloseTo(36.4)
    expect(test.thresholds[1]).toBeCloseTo(63.6)

    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon
    expect(iconAt(1)).toMatchObject({ band: 2, glyph: '●', color: 'rgb(0, 176, 80)', showValue: false })
    expect(iconAt(2)).toMatchObject({ band: 1, glyph: '●', color: 'rgb(255, 192, 0)', showValue: false })
    expect(iconAt(3)).toMatchObject({ band: 0, glyph: '●', color: 'rgb(207, 0, 0)', showValue: false })
  })

  it('draws custom icons for each band in a binary workbook', async () => {
    const bytes = book(
      x14Rows,
      x14IconRules({
        cfvos: [x14Cfvo(4, 0), x14Cfvo(4, 33), x14Cfvo(4, 67)],
        icons: [
          [5, 0],
          [2, 1],
          [7, 2],
        ],
      }),
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({ kind: 'iconSet', iconSet: '3Arrows' })
    if (test.kind !== 'iconSet') return
    expect(test.thresholds[0]).toBeCloseTo(36.4)
    expect(test.thresholds[1]).toBeCloseTo(63.6)
    expect(test.icons).toEqual([
      { iconSet: '3Signs', index: 0 },
      { iconSet: '3Flags', index: 1 },
      { iconSet: '3Symbols2', index: 2 },
    ])

    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon
    expect(iconAt(1)).toMatchObject({
      iconSet: '3Signs',
      band: 0,
      glyph: '\u2716',
      color: 'rgb(207, 0, 0)',
    })
    expect(iconAt(2)).toMatchObject({
      iconSet: '3Flags',
      band: 1,
      glyph: '\u2691',
      color: 'rgb(255, 192, 0)',
    })
    expect(iconAt(3)).toMatchObject({
      iconSet: '3Symbols2',
      band: 2,
      glyph: '\u2714',
      color: 'rgb(0, 176, 80)',
    })
  })

  it('hides the icon for a no-icon band in a binary workbook', async () => {
    const bytes = book(
      x14Rows,
      x14IconRules({
        cfvos: [x14Cfvo(4, 0), x14Cfvo(4, 33), x14Cfvo(4, 67)],
        icons: [
          [5, 0],
          [0xffffffff, 0xffffffff],
          [7, 2],
        ],
      }),
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const icon = conditionalStyle(
      sheet.cells.get(cellKey(2, 1)),
      sheet.conditional,
      2,
      1,
    )?.icon

    expect(icon).toMatchObject({ iconSet: 'NoIcons', glyph: '', showValue: true })
    expect(sheet.cells.get(cellKey(2, 1))?.display).toBe('50')
  })

  it('honours reverse and hidden values for a binary custom icon set', async () => {
    const bytes = book(
      x14Rows,
      x14IconRules({
        showValue: false,
        reverse: true,
        cfvos: [x14Cfvo(4, 0), x14Cfvo(4, 33), x14Cfvo(4, 67)],
        icons: [
          [5, 0],
          [2, 1],
          [7, 2],
        ],
      }),
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon

    expect(sheet.conditional[0].test).toMatchObject({
      kind: 'iconSet',
      showValue: false,
      reverse: true,
    })
    expect(iconAt(1)).toMatchObject({
      iconSet: '3Symbols2',
      band: 2,
      glyph: '\u2714',
      color: 'rgb(0, 176, 80)',
      showValue: false,
    })
    expect(iconAt(3)).toMatchObject({
      iconSet: '3Signs',
      band: 0,
      glyph: '\u2716',
      color: 'rgb(207, 0, 0)',
      showValue: false,
    })
  })

  it('reads threshold formulas in a binary custom icon set', async () => {
    const bytes = book(
      x14Rows,
      x14IconRules({
        cfvos: [
          x14Cfvo(4, 0),
          x14Cfvo(4, 0, formulaNum(50)),
          x14Cfvo(4, 80),
        ],
        icons: [
          [5, 0],
          [2, 1],
          [7, 2],
        ],
      }),
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({ kind: 'iconSet' })
    if (test.kind !== 'iconSet') return
    expect(test.thresholds[0]).toBeCloseTo(50)
    expect(test.thresholds[1]).toBeCloseTo(74)
    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon
    expect(iconAt(1)?.band).toBe(0)
    expect(iconAt(2)?.band).toBe(1)
    expect(iconAt(3)?.band).toBe(2)
  })

  it('ignores a binary custom icon set with invalid icons', async () => {
    const base = {
      cfvos: [x14Cfvo(4, 0), x14Cfvo(4, 33), x14Cfvo(4, 67)],
    }
    const cases = [
      { ...base, icons: [[5, 0], [2, 1]] as [number, number][] },
      { ...base, icons: [[99, 0], [2, 1], [7, 2]] as [number, number][] },
      { ...base, icons: [[5, 3], [2, 1], [7, 2]] as [number, number][] },
      {
        ...base,
        icons: [[0xffffffff, 1], [2, 1], [7, 2]] as [number, number][],
      },
      { ...base, set: 99, icons: [[5, 0], [2, 1], [7, 2]] as [number, number][] },
    ]
    for (const options of cases) {
      const sheet = (await readWorkbook(book(x14Rows, x14IconRules(options), []))).sheets[0]
      expect(sheet.conditional).toEqual([])
      expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('10')
    }
  })

  it('applies a formula rule from a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 1),
        rowRecord(2),
        cellReal(1, 2),
        rowRecord(3),
        cellReal(1, 3),
        rowRecord(4),
        cellReal(1, 4),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 4, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 2,
          template: 1,
          dxfId: 0,
          formulas: [[...formulaFuncVar(0x0008, 0), ...formulaFunc(0x01a4)]],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    expect(sheet.conditional).toHaveLength(1)
    expect(sheet.conditional[0].test.kind).toBe('formula')
    const fillAt = (row: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, 1)),
        sheet.conditional,
        row,
        1,
        sheet.cells,
      )?.fill
    expect(fillAt(1)).toBeUndefined()
    expect(fillAt(2)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3)).toBeUndefined()
    expect(fillAt(4)).toBe('rgb(255, 0, 0)')
  })

  it('resolves references in a binary formula rule', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 5),
        rowRecord(2),
        cellReal(1, 20),
        rowRecord(3),
        cellReal(1, 30),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 2,
          template: 1,
          dxfId: 0,
          formulas: [[...formulaRef(1, 1), ...formulaInt(10), 0x0d]],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const fillAt = (row: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, 1)),
        sheet.conditional,
        row,
        1,
        sheet.cells,
      )?.fill
    expect(fillAt(1)).toBeUndefined()
    expect(fillAt(2)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3)).toBe('rgb(255, 0, 0)')
  })

  it('ignores a binary formula rule it cannot evaluate', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 20)],
      [
        beginConditionalFormatting([{ r1: 1, r2: 1, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 2,
          template: 1,
          dxfId: 0,
          formulas: [[...formulaFuncVar(0xffff, 0)]],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    expect(sheet.conditional).toEqual([])
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1, sheet.cells),
    ).toBeNull()
  })

  it('highlights a time period from a binary workbook', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 15, 12))
    try {
      const bytes = book(
        [
          rowRecord(1),
          cellReal(1, dateSerial(2026, 1, 5)),
          rowRecord(2),
          cellReal(1, dateSerial(2025, 12, 20)),
        ],
        [
          beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
          cfRuleRecord({ type: 2, template: 0x18, dxfId: 0 }),
          endCfRule(),
          endConditionalFormatting(),
        ],
        [{ fill: [255, 0, 0] }],
      )

      const sheet = (await readWorkbook(bytes)).sheets[0]
      expect(sheet.conditional[0].test).toEqual({
        kind: 'timePeriod',
        period: 'thisMonth',
        from: dateSerial(2026, 1, 1),
        to: dateSerial(2026, 2, 1),
      })
      const fillAt = (row: number) =>
        conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.fill
      expect(fillAt(1)).toBe('rgb(255, 0, 0)')
      expect(fillAt(2)).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('applies a stopping rule from a binary workbook', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 20),
        rowRecord(2),
        cellReal(1, 7),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 1,
          template: 0,
          dxfId: 0,
          priority: 2,
          param: 5,
          formulas: [formulaInt(5)],
        }),
        endCfRule(),
        cfRuleRecord({
          type: 1,
          template: 0,
          dxfId: 1,
          priority: 1,
          param: 5,
          flags: 0x02,
          formulas: [formulaInt(10)],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [
        { fill: [255, 0, 0] },
        { fill: [0, 0, 255] },
      ],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    expect(sheet.conditional.map((rule) => rule.priority)).toEqual([1, 2])
    expect(sheet.conditional[0].stopIfTrue).toBe(true)
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({
      fill: 'rgb(0, 0, 255)',
    })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
  })

  it('resolves a binary rule that compares cells', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 20),
        cellReal(2, 20),
        rowRecord(2),
        cellReal(1, 5),
        cellReal(2, 5),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 2, c2: 2 }]),
        cfRuleRecord({
          type: 1,
          template: 0,
          dxfId: 0,
          param: 3,
          formulas: [formulaRef(1, 1)],
        }),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [{ fill: [255, 0, 0] }],
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toMatchObject({ kind: 'compare', operator: 'equal', value: 20 })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 2)), sheet.conditional, 1, 2)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 2)), sheet.conditional, 2, 2)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
  })

  it('styles a binary cell from an extended comparison rule', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 3), rowRecord(2), cellReal(1, 7)],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 1,
          template: 0,
          dxfId: 0,
          priority: 1,
          param: 5,
          formulas: [formulaInt(5)],
        }),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [{ fill: [255, 0, 0] }],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toMatchObject({
      kind: 'compare',
      operator: 'greaterThan',
      value: 5,
    })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1),
    ).toBeNull()
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('styles a binary cell from an extended formula rule', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 3), rowRecord(2), cellReal(1, 7)],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 2,
          template: 1,
          dxfId: 0,
          priority: 1,
          formulas: [[...formulaRef(1, 1), ...formulaInt(5), 0x0d]],
        }),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [{ fill: [255, 0, 0] }],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const fillAt = (row: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, 1)),
        sheet.conditional,
        row,
        1,
        sheet.cells,
      )?.fill

    expect(fillAt(1)).toBeUndefined()
    expect(fillAt(2)).toBe('rgb(255, 0, 0)')
  })

  it('draws a binary colour scale from an extended rule', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 3, template: 2, dxfId: 0xffffffff }),
        beginColorScale14(),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([255, 255, 255]),
        color14Record([255, 0, 0]),
        endColorScale14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const test = sheet.conditional[0]?.test

    expect(test).toMatchObject({ kind: 'scale' })
    if (!test || test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([0, 100])
    expect(test.stops.map((stop) => stop.color)).toEqual([
      'rgb(255, 255, 255)',
      'rgb(255, 0, 0)',
    ])
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1),
    ).toMatchObject({ fill: 'rgb(255, 255, 255)' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1),
    ).toMatchObject({ fill: 'rgb(255, 128, 128)' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(3, 1)), sheet.conditional, 3, 1),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('draws a binary data bar from an extended rule', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 10),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(5, 95, false),
        cfvo14Record(8),
        cfvo14Record(9),
        color14Record([0, 112, 192]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({
      kind: 'dataBar',
      low: 0,
      high: 100,
      color: 'rgb(0, 112, 192)',
      showValue: false,
      minLength: 5,
      maxLength: 95,
    })
    const barAt = (row: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, 1)),
        sheet.conditional,
        row,
        1,
      )?.bar
    expect(barAt(1)).toEqual({ width: 14, color: 'rgb(0, 112, 192)', showValue: false })
    expect(barAt(2)).toEqual({ width: 50, color: 'rgb(0, 112, 192)', showValue: false })
    expect(barAt(3)).toEqual({ width: 95, color: 'rgb(0, 112, 192)', showValue: false })
  })

  it('draws a binary data bar with a gradient fill', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(5, 95, false, { flags: 0x02 }),
        cfvo14Record(1, 0),
        cfvo14Record(1, 100),
        color14Record([0, 112, 192]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toMatchObject({ kind: 'dataBar', gradient: true })
    const bar = conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)?.bar
    expect(bar).toEqual({
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: false,
      gradient: 'left',
    })
  })

  it('keeps a binary data bar solid when the gradient flag is clear', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 50)],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 1, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(5, 95, false),
        cfvo14Record(1, 0),
        cfvo14Record(1, 100),
        color14Record([0, 112, 192]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional[0]?.test).not.toHaveProperty('gradient')
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)?.bar,
    ).toEqual({ width: 50, color: 'rgb(0, 112, 192)', showValue: false })
  })

  it('draws a binary data bar rule with the expression template', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 25), rowRecord(2), cellReal(1, 75)],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 0, dxfId: 0xffffffff }),
        beginDataBar14(10, 90, true),
        cfvo14Record(1, 0),
        cfvo14Record(1, 100),
        color14Record([0, 112, 192]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional[0]?.test).toMatchObject({
      kind: 'dataBar',
      low: 0,
      high: 100,
      color: 'rgb(0, 112, 192)',
    })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)?.bar,
    ).toEqual({ width: 30, color: 'rgb(0, 112, 192)', showValue: true })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)?.bar,
    ).toEqual({ width: 70, color: 'rgb(0, 112, 192)', showValue: true })
  })

  it("reads a threshold formula in a binary extended rule", async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 10),
        cellReal(2, 0),
        rowRecord(2),
        cellReal(2, 50),
        rowRecord(3),
        cellReal(2, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 2, c2: 2 }]),
        cfRule14Record({ type: 3, template: 2, dxfId: 0xffffffff }),
        beginColorScale14(),
        cfvo14Record(2),
        cfvo14Record(4, 0, [
          ...formulaRef(1, 1, { absoluteRow: true, absoluteColumn: true }),
          ...formulaInt(5),
          0x05,
        ]),
        cfvo14Record(3),
        color14Record([255, 255, 255]),
        color14Record([255, 255, 0]),
        color14Record([255, 0, 0]),
        endColorScale14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const test = sheet.conditional[0]?.test

    expect(test).toMatchObject({ kind: 'scale' })
    if (!test || test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([0, 50, 100])
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 2)), sheet.conditional, 1, 2),
    ).toMatchObject({ fill: 'rgb(255, 255, 255)' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 2)), sheet.conditional, 2, 2),
    ).toMatchObject({ fill: 'rgb(255, 255, 0)' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(3, 2)), sheet.conditional, 3, 2),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('ignores a binary extended rule it cannot read', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 20)],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 1, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 2,
          template: 1,
          dxfId: 0,
          formulas: [[0x18]],
        }),
        endCfRule14(),
        endConditionalFormatting14(),
        beginConditionalFormatting14([{ r1: 1, r2: 1, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(5, 95, true),
        cfvo14Record(1, Number.NaN),
        cfvo14Record(3),
        color14Record([0, 112, 192]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('20')
  })

  it('extends a classic binary data bar', async () => {
    const guid = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar(5, 95, true),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([0, 112, 192]),
        endDataBar(),
        cfRuleExtRecord(guid),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 4,
          template: 3,
          dxfId: 0,
          priority: -1,
          guid,
          fGuid: 1,
        }),
        beginDataBar14(20, 80, false),
        cfvo14Record(2),
        cfvo14Record(3),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({
      kind: 'dataBar',
      low: 0,
      high: 100,
      color: 'rgb(0, 112, 192)',
      showValue: false,
      minLength: 20,
      maxLength: 80,
    })
    const barAt = (row: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, 1)),
        sheet.conditional,
        row,
        1,
        sheet.cells,
      )?.bar
    expect(barAt(1)).toEqual({
      width: 20,
      color: 'rgb(0, 112, 192)',
      showValue: false,
    })
    expect(barAt(2)).toEqual({
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: false,
    })
    expect(barAt(3)).toEqual({
      width: 80,
      color: 'rgb(0, 112, 192)',
      showValue: false,
    })
  })

  it('draws a data bar border and axis in the colours the rule names', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 50),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(0, 100, true, { axisPosition: 1, flags: 0x01 }),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([0, 112, 192]),
        color14Record([255, 0, 0]),
        color14Record([128, 128, 128]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({
      kind: 'dataBar',
      low: 0,
      high: 100,
      color: 'rgb(0, 112, 192)',
      showValue: true,
      minLength: 0,
      maxLength: 100,
      axisPosition: 'midpoint',
      borderColor: 'rgb(255, 0, 0)',
      axisColor: 'rgb(128, 128, 128)',
    })
    const bar = conditionalStyle(
      sheet.cells.get(cellKey(2, 1)),
      sheet.conditional,
      2,
      1,
    )?.bar
    expect(bar).toEqual({
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: true,
      left: 50,
      borderColor: 'rgb(255, 0, 0)',
      axis: { left: 50, color: 'rgb(128, 128, 128)' },
    })
  })

  it('draws a negative data bar on the negative side in its own colour', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, -100),
        rowRecord(2),
        cellReal(1, -25),
        rowRecord(3),
        cellReal(1, 50),
        rowRecord(4),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 4, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(0, 100, true, { flags: 0x0d }),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([0, 112, 192]),
        color14Record([255, 192, 0]),
        color14Record([192, 0, 0]),
        color14Record([112, 48, 160]),
        color14Record([128, 128, 128]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toMatchObject({
      kind: 'dataBar',
      low: -100,
      high: 100,
      color: 'rgb(0, 112, 192)',
      borderColor: 'rgb(255, 192, 0)',
      negativeColor: 'rgb(192, 0, 0)',
      negativeBorderColor: 'rgb(112, 48, 160)',
      axisColor: 'rgb(128, 128, 128)',
    })
    const barAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.bar
    expect(barAt(2)).toEqual({
      width: 25,
      color: 'rgb(192, 0, 0)',
      showValue: true,
      left: 25,
      borderColor: 'rgb(112, 48, 160)',
      axis: { left: 50, color: 'rgb(128, 128, 128)' },
    })
    expect(barAt(3)).toEqual({
      width: 50,
      color: 'rgb(0, 112, 192)',
      showValue: true,
      left: 50,
      borderColor: 'rgb(255, 192, 0)',
      axis: { left: 50, color: 'rgb(128, 128, 128)' },
    })
  })

  it('draws a data bar right to left when the rule directs it', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 25),
        rowRecord(3),
        cellReal(1, 100),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar14(0, 100, true, { direction: 2 }),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([0, 112, 192]),
        color14Record([128, 128, 128]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toMatchObject({
      kind: 'dataBar',
      direction: 'rightToLeft',
      color: 'rgb(0, 112, 192)',
    })
    const bar = conditionalStyle(
      sheet.cells.get(cellKey(2, 1)),
      sheet.conditional,
      2,
      1,
    )?.bar
    expect(bar).toEqual({
      width: 25,
      color: 'rgb(0, 112, 192)',
      showValue: true,
      left: 75,
    })
  })

  it('draws a classic binary data bar extension with border and negative colours', async () => {
    const guid = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, -25),
        rowRecord(2),
        cellReal(1, 50),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar(5, 95, true),
        cfvoRecord(1, -100),
        cfvoRecord(1, 100),
        colorRecord([0, 112, 192]),
        endDataBar(),
        cfRuleExtRecord(guid),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting14([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 4,
          template: 3,
          dxfId: 0,
          priority: -1,
          guid,
          fGuid: 1,
        }),
        beginDataBar14(20, 80, true, { flags: 0x0d }),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([255, 192, 0]),
        color14Record([192, 0, 0]),
        color14Record([112, 48, 160]),
        color14Record([128, 128, 128]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toMatchObject({
      kind: 'dataBar',
      low: -100,
      high: 100,
      color: 'rgb(0, 112, 192)',
      minLength: 20,
      maxLength: 80,
      borderColor: 'rgb(255, 192, 0)',
      negativeColor: 'rgb(192, 0, 0)',
      negativeBorderColor: 'rgb(112, 48, 160)',
      axisColor: 'rgb(128, 128, 128)',
    })
    const bar = conditionalStyle(
      sheet.cells.get(cellKey(1, 1)),
      sheet.conditional,
      1,
      1,
    )?.bar
    expect(bar).toMatchObject({
      color: 'rgb(192, 0, 0)',
      borderColor: 'rgb(112, 48, 160)',
      axis: { left: 50, color: 'rgb(128, 128, 128)' },
    })
  })

  it('applies an active-rule formula to a classic binary visual rule', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 10),
        rowRecord(3),
        cellReal(1, 20),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 3,
          template: 2,
          dxfId: 0xffffffff,
          activity: [...formulaRef(1, 1), ...formulaInt(5), 0x0d],
        }),
        beginColorScale(),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([255, 255, 255]),
        colorRecord([255, 0, 0]),
        endColorScale(),
        endCfRule(),
        endConditionalFormatting(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.active).toBeDefined()
    expect(rule.test).toMatchObject({ kind: 'scale' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1, sheet.cells),
    ).toBeNull()
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1, sheet.cells),
    ).toMatchObject({ fill: 'rgb(255, 128, 128)' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(3, 1)), sheet.conditional, 3, 1, sheet.cells),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('applies an active-rule formula to an extended binary visual rule', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        rowRecord(2),
        cellReal(1, 10),
        rowRecord(3),
        cellReal(1, 20),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 3, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 3,
          template: 2,
          dxfId: 0xffffffff,
          activity: [...formulaRef(1, 1), ...formulaInt(5), 0x0d],
        }),
        beginColorScale14(),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([255, 255, 255]),
        color14Record([255, 0, 0]),
        endColorScale14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.active).toBeDefined()
    expect(rule.test).toMatchObject({ kind: 'scale' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1, sheet.cells),
    ).toBeNull()
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1, sheet.cells),
    ).toMatchObject({ fill: 'rgb(255, 128, 128)' })
    expect(
      conditionalStyle(sheet.cells.get(cellKey(3, 1)), sheet.conditional, 3, 1, sheet.cells),
    ).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('applies an extended binary filter rule', async () => {
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 1),
        cellReal(2, 1),
        rowRecord(2),
        cellReal(1, 2),
        cellReal(2, 2),
        rowRecord(3),
        cellReal(1, 3),
        cellReal(2, 3),
        rowRecord(4),
        cellReal(1, 4),
        cellReal(2, 4),
      ],
      [
        beginConditionalFormatting14([{ r1: 1, r2: 4, c1: 1, c2: 1 }]),
        cfRule14Record({ type: 5, template: 5, dxfId: 0, param: 2, flags: 0 }),
        endCfRule14(),
        endConditionalFormatting14(),
        beginConditionalFormatting14([{ r1: 1, r2: 4, c1: 2, c2: 2 }]),
        cfRule14Record({ type: 5, template: 5, dxfId: 0, param: 50, flags: 0x18 }),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [{ fill: [255, 0, 0] }],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional[0]?.test).toMatchObject({
      kind: 'rank',
      mode: 'top',
      count: 2,
      percent: false,
    })
    expect(sheet.conditional[1]?.test).toMatchObject({
      kind: 'rank',
      mode: 'bottom',
      count: 50,
      percent: true,
    })
    const fillAt = (row: number, column: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, column)),
        sheet.conditional,
        row,
        column,
        sheet.cells,
      )?.fill
    expect(fillAt(1, 1)).toBeUndefined()
    expect(fillAt(2, 1)).toBeUndefined()
    expect(fillAt(3, 1)).toBe('rgb(255, 0, 0)')
    expect(fillAt(4, 1)).toBe('rgb(255, 0, 0)')
    expect(fillAt(1, 2)).toBe('rgb(255, 0, 0)')
    expect(fillAt(2, 2)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3, 2)).toBeUndefined()
    expect(fillAt(4, 2)).toBeUndefined()
  })

  it('leaves a classic binary data bar unchanged when its extension cannot be read', async () => {
    const first = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
    const second = [16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
    const missing = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9]
    const bytes = book(
      [
        rowRecord(1),
        cellReal(1, 0),
        cellReal(2, 0),
        rowRecord(2),
        cellReal(1, 100),
        cellReal(2, 100),
      ],
      [
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRuleRecord({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar(5, 95, true),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([0, 112, 192]),
        endDataBar(),
        cfRuleExtRecord(first),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting([{ r1: 1, r2: 2, c1: 2, c2: 2 }]),
        cfRuleRecord({ type: 4, template: 3, dxfId: 0xffffffff }),
        beginDataBar(5, 95, true),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([0, 0, 255]),
        endDataBar(),
        cfRuleExtRecord(second),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting14([{ r1: 1, r2: 2, c1: 1, c2: 1 }]),
        cfRule14Record({
          type: 4,
          template: 3,
          dxfId: 0,
          priority: -1,
          guid: missing,
          fGuid: 1,
        }),
        beginDataBar14(20, 80, false),
        cfvo14Record(2),
        cfvo14Record(3),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
        beginConditionalFormatting14([{ r1: 1, r2: 2, c1: 2, c2: 2 }]),
        cfRule14Record({
          type: 4,
          template: 3,
          dxfId: 0,
          priority: -1,
          guid: second,
          fGuid: 1,
        }),
        record(0x041b, [...u32(0), 10]),
        endDataBar14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional).toHaveLength(2)
    expect(sheet.conditional[0]?.test).toMatchObject({
      kind: 'dataBar',
      color: 'rgb(0, 112, 192)',
      showValue: true,
      minLength: 5,
      maxLength: 95,
    })
    expect(sheet.conditional[1]?.test).toMatchObject({
      kind: 'dataBar',
      color: 'rgb(0, 0, 255)',
      showValue: true,
      minLength: 5,
      maxLength: 95,
    })
  })

  it('ignores a binary visual rule whose display-condition formula cannot be read', async () => {
    const bytes = book(
      [rowRecord(1), cellReal(1, 50), cellReal(2, 50)],
      [
        beginConditionalFormatting([{ r1: 1, r2: 1, c1: 1, c2: 1 }]),
        cfRuleRecord({
          type: 3,
          template: 2,
          dxfId: 0xffffffff,
          activity: [0x18],
        }),
        beginColorScale(),
        cfvoRecord(2),
        cfvoRecord(3),
        colorRecord([255, 255, 255]),
        colorRecord([255, 0, 0]),
        endColorScale(),
        endCfRule(),
        endConditionalFormatting(),
        beginConditionalFormatting14([{ r1: 1, r2: 1, c1: 2, c2: 2 }]),
        cfRule14Record({
          type: 3,
          template: 2,
          dxfId: 0xffffffff,
          activity: [0x18],
        }),
        beginColorScale14(),
        cfvo14Record(2),
        cfvo14Record(3),
        color14Record([255, 255, 255]),
        color14Record([255, 0, 0]),
        endColorScale14(),
        endCfRule14(),
        endConditionalFormatting14(),
      ],
      [],
    )
    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('50')
    expect(sheet.cells.get(cellKey(1, 2))?.display).toBe('50')
  })
})
