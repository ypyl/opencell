import { describe, expect, it } from 'vitest'
import {
  BOF,
  BOOLERR,
  CONTINUE,
  EOF,
  FORMULA,
  LABELSST,
  MERGEDCELLS,
  MULRK,
  NUMBER,
  RK,
  STRING,
  concat,
  double,
  record,
  u16,
  u32,
} from '../test/biff-builder'
import { buildCompoundFile } from '../test/cfb-builder'
import { buildXls, sstHeader, sstRichText, sstText } from '../test/xls-builder'
import { buildZip } from '../test/zip-builder'
import { cellKey } from '../model/types'
import { readXlsChart, resolveXlsCharts } from './charts'
import { readXls, rkNumber } from './read'

describe('the legacy reader', () => {
  it('decodes a packed number', () => {
    expect(rkNumber((5 << 2) | 0x02)).toBe(5)
    expect(rkNumber((1234 << 2) | 0x02 | 0x01)).toBe(12.34)

    // 0.5 as a double is 3F E0 00 00 00 00 00 00, so its top word is 0x3FE00000.
    expect(rkNumber(0x3fe00000)).toBe(0.5)
  })

  it('shows the cells of a legacy workbook', async () => {
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [
              record(LABELSST, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
              record(NUMBER, [1, 0, 1, 0, 0, 0, ...double(42.5)]),
              record(RK, [2, 0, 2, 0, 0, 0, ...u32((7 << 2) | 0x02)]),
              record(BOOLERR, [3, 0, 0, 0, 0, 0, 1, 0]),
              record(FORMULA, [4, 0, 0, 0, 0, 0, ...double(3)]),
              record(FORMULA, [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff]),
              record(STRING, [
                ...u16(6),
                0,
                ...Uint8Array.from('result', (c) => c.charCodeAt(0)),
              ]),
              record(FORMULA, [6, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0xff, 0xff]),
              record(FORMULA, [7, 0, 0, 0, 0, 0, 2, 0, 0x02, 0, 0, 0, 0xff, 0xff]),
              record(FORMULA, [8, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0xff, 0xff]),
            ],
          },
        ],
        { sst: [[...sstHeader(1), ...sstText('hello')]] },
      ),
    )

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Sheet1'])

    const cells = workbook.sheets[0].cells
    expect(cells.get(cellKey(1, 1))?.display).toBe('hello')
    expect(cells.get(cellKey(2, 2))?.display).toBe('42.5')
    expect(cells.get(cellKey(3, 3))?.display).toBe('7')
    expect(cells.get(cellKey(4, 1))?.display).toBe('TRUE')
    expect(cells.get(cellKey(5, 1))?.display).toBe('3')
    expect(cells.get(cellKey(6, 1))?.display).toBe('result')
    expect(cells.get(cellKey(6, 1))?.formula).toBe(true)
    expect(cells.get(cellKey(7, 1))).toMatchObject({ type: 'boolean', display: 'TRUE' })
    expect(cells.get(cellKey(8, 1))).toMatchObject({ type: 'error', display: '#VALUE!' })
    expect(cells.get(cellKey(9, 1))).toMatchObject({ type: 'text', value: '', display: '' })
    expect(cells.get(cellKey(5, 1))?.formula).toBe(true)
    expect(cells.get(cellKey(2, 2))?.formula).toBe(false)
  })

  it('reads formula results stored with older formula opcodes', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            record(0x0206, [0, 0, 0, 0, 0, 0, ...double(2)]),
            record(0x0406, [1, 0, 0, 0, 0, 0, ...double(3)]),
          ],
        },
      ]),
    )

    const cells = workbook.sheets[0].cells
    expect(cells.get(cellKey(1, 1))).toMatchObject({ display: '2', formula: true })
    expect(cells.get(cellKey(2, 1))).toMatchObject({ display: '3', formula: true })
  })

  it('skips cell records inside an embedded chart substream', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)]),
            record(BOF, [...u16(0x0600), ...u16(0x0020), 0, 0, 0, 0, 0, 0, 0, 0]),
            record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(99)]),
            record(NUMBER, [0, 1, 0, 0, 0, 0, ...double(88)]),
            record(EOF, []),
            record(NUMBER, [1, 0, 0, 0, 0, 0, ...double(2)]),
          ],
        },
      ]),
    )

    const cells = workbook.sheets[0].cells
    expect(cells.size).toBe(2)
    expect(cells.get(cellKey(1, 1))?.display).toBe('1')
    expect(cells.get(cellKey(2, 1))?.display).toBe('2')
    expect(cells.has(cellKey(1, 2))).toBe(false)
  })

  it('reads only the cells a MULRK record packs', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            record(MULRK, [
              ...u16(0),
              ...u16(0),
              ...u16(0),
              ...u32((1 << 2) | 0x02),
              ...u16(0),
              ...u32((2 << 2) | 0x02),
              ...u16(1),
            ]),
          ],
        },
      ]),
    )

    const cells = workbook.sheets[0].cells
    expect(cells.size).toBe(2)
    expect(cells.get(cellKey(1, 1))?.display).toBe('1')
    expect(cells.get(cellKey(1, 2))?.display).toBe('2')
    expect(cells.has(cellKey(1, 3))).toBe(false)
  })

  it('reads a shared string that a continue record splits', async () => {
    const text = 'abcdef'
    const first = [...u16(text.length), 0, ...Uint8Array.from('abc', (c) => c.charCodeAt(0))]
    const rest = [0, ...Uint8Array.from('def', (c) => c.charCodeAt(0))]

    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(LABELSST, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
          },
        ],
        { sst: [[...sstHeader(1), ...first], rest] },
      ),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('abcdef')
  })

  it('skips the continuation option when a shared string header ends the record', async () => {
    const firstHeader = [...u16(2), 0]
    const rest = [0, ...'hi'.split('').map((c) => c.charCodeAt(0)), ...u16(2), 0, ...'ok'.split('').map((c) => c.charCodeAt(0))]

    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [
              record(LABELSST, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
              record(LABELSST, [0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
            ],
          },
        ],
        { sst: [[...sstHeader(2), ...firstHeader], rest] },
      ),
    )

    const cells = workbook.sheets[0].cells
    expect(cells.get(cellKey(1, 1))?.display).toBe('hi')
    expect(cells.get(cellKey(1, 2))?.display).toBe('ok')
  })

describe('rich text in a legacy workbook', () => {
  const font = (options: {
    size: number
    bold?: boolean
    italic?: boolean
    underline?: boolean
    strike?: boolean
    color?: number
  }) =>
    record(0x0031, [
      ...u16(Math.round(options.size * 20)),
      ...u16((options.italic ? 0x02 : 0) | (options.strike ? 0x08 : 0)),
      ...u16(options.color ?? 0x7fff),
      ...u16(options.bold ? 700 : 400),
      ...u16(0),
      options.underline ? 1 : 0,
      2,
      0,
      0,
      5,
      0,
      ...Uint8Array.from('Arial', (c) => c.charCodeAt(0)),
    ])

  const fonts = [
    font({ size: 11, bold: true, color: 10 }),
    font({ size: 14, italic: true, underline: true, strike: true, color: 12 }),
  ]
  const xf = record(0x00e0, new Array<number>(20).fill(0))
  const cell = record(LABELSST, new Array<number>(10).fill(0))
  const read = (sst: number[][]) =>
    readXls(
      buildXls([{ name: 'Sheet1', records: [cell] }], {
        globals: [...fonts, xf],
        sst,
      }),
    )

  it('draws each run of a legacy rich text cell', async () => {
    const workbook = await read([
      [
        ...sstHeader(1),
        ...sstRichText('Bold italic', [
          { ich: 0, ifnt: 0 },
          { ich: 5, ifnt: 1 },
        ]),
      ],
    ])
    const shared = workbook.sheets[0].cells.get(cellKey(1, 1))

    expect(shared?.display).toBe('Bold italic')
    expect(shared?.runs).toHaveLength(2)
    expect(shared?.runs?.[0]).toMatchObject({
      text: 'Bold ',
      bold: true,
      size: 11,
      color: 'rgb(255, 0, 0)',
    })
    expect(shared?.runs?.[1]).toMatchObject({
      text: 'italic',
      italic: true,
      underline: true,
      strike: true,
      size: 14,
      color: 'rgb(0, 0, 255)',
    })
  })

  it('keeps a legacy plain string without runs', async () => {
    const workbook = await read([[...sstHeader(1), ...sstText('plain')]])
    const shared = workbook.sheets[0].cells.get(cellKey(1, 1))

    expect(shared?.display).toBe('plain')
    expect(shared?.runs).toBeUndefined()
  })

  it('keeps the whole text of a legacy rich string with unreadable run formatting', async () => {
    const workbook = await read([
      [
        ...sstHeader(1),
        ...sstRichText('Bold fallback', [
          { ich: 0, ifnt: 0 },
          { ich: 5, ifnt: 99 },
          { ich: 3, ifnt: 1 },
          { ich: 13, ifnt: 0 },
        ]),
      ],
    ])
    const shared = workbook.sheets[0].cells.get(cellKey(1, 1))

    expect(shared?.display).toBe('Bold fallback')
    expect(shared?.runs).toHaveLength(2)
    expect(shared?.runs?.[0]).toMatchObject({ text: 'Bold ', bold: true })
    expect(shared?.runs?.[1]).toEqual({ text: 'fallback' })
  })

  it('reads a legacy rich string split across continuation records', async () => {
    const rich = sstRichText('Bold italic', [
      { ich: 0, ifnt: 0 },
      { ich: 5, ifnt: 1 },
    ])
    const workbook = await read([
      [...sstHeader(1), ...rich.slice(0, 10)],
      [0, ...rich.slice(10, 16)],
      [0, ...rich.slice(16)],
    ])
    const shared = workbook.sheets[0].cells.get(cellKey(1, 1))

    expect(shared?.display).toBe('Bold italic')
    expect(shared?.runs).toHaveLength(2)
    expect(shared?.runs?.[0]).toMatchObject({ text: 'Bold ', bold: true })
    expect(shared?.runs?.[1]).toMatchObject({
      text: 'italic',
      italic: true,
      underline: true,
      strike: true,
    })
  })
})

  it('refuses an encrypted legacy workbook', async () => {
    await expect(
      readXls(buildXls([{ name: 'Sheet1', records: [] }], { filePass: true })),
    ).rejects.toThrow(/encrypted/)
  })

  it('clamps row default styles to the sheet columns', async () => {
    const xf = record(0x00e0, new Array(20).fill(0))
    const rowStyle = record(0x0208, [
      ...u16(0),
      ...u16(0),
      ...u16(65535),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(0x80),
    ])

    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [rowStyle] }], { globals: [xf] }),
    )

    const sheet = workbook.sheets[0]
    expect(sheet.painted.size).toBe(26)
    expect(sheet.painted.has(cellKey(1, 1))).toBe(true)
    expect(sheet.painted.has(cellKey(1, 27))).toBe(false)
  })

  it('refuses a workbook older than Excel 97', async () => {
    await expect(
      readXls(buildXls([{ name: 'Sheet1', records: [] }], { version: 0x0500 })),
    ).rejects.toThrow(/Excel 95/)
  })

  it('refuses a compound file with no workbook stream', async () => {
    await expect(
      readXls(buildCompoundFile([{ name: 'Something', data: new Uint8Array(8) }])),
    ).rejects.toThrow(/workbook stream/)
  })

  it('marks a hidden legacy sheet as hidden', async () => {
    const workbook = await readXls(
      buildXls([
        { name: 'Shown', records: [] },
        { name: 'Hidden', hidden: true, records: [] },
      ]),
    )

    expect(workbook.sheets.map((sheet) => sheet.hidden)).toEqual([false, true])
  })

  it('records the active sheet the workbook names', async () => {
    const window1 = (active: number) =>
      record(0x003d, [
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(active),
        ...u16(0),
        ...u16(1),
        ...u16(500),
      ])

    const workbook = await readXls(
      buildXls(
        [
          { name: 'First', records: [] },
          { name: 'Second', records: [] },
        ],
        { globals: [window1(1)] },
      ),
    )
    expect(workbook.activeSheet).toBe(1)

    const plain = await readXls(buildXls([{ name: 'First', records: [] }]))
    expect(plain.activeSheet).toBeUndefined()
  })

  it("clamps a legacy sheet's AutoFilter range to the sheet", async () => {
    const filterDatabase = (sheetIndex: number) =>
      record(0x0018, [
        ...u16(0x0021),
        0,
        1,
        ...u16(11),
        ...u16(0),
        ...u16(sheetIndex),
        0,
        0,
        0,
        0,
        0,
        0x0d,
        0x3b,
        ...u16(0),
        ...u16(0),
        ...u16(65535),
        ...u16(0),
        ...u16(2),
      ])
    const cell = record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)])

    const workbook = await readXls(
      buildXls(
        [{ name: 'Sheet1', records: [record(0x009d, [3, 0]), cell] }],
        { globals: [filterDatabase(1)] },
      ),
    )
    expect(workbook.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 100, c2: 3 }])
  })

  it("reads a legacy sheet's AutoFilter range", async () => {
    const filterDatabase = (sheetIndex: number) =>
      record(0x0018, [
        ...u16(0x0021),
        0,
        1,
        ...u16(11),
        ...u16(0),
        ...u16(sheetIndex),
        0,
        0,
        0,
        0,
        0,
        0x0d,
        0x3b,
        ...u16(0),
        ...u16(0),
        ...u16(9),
        ...u16(0),
        ...u16(2),
      ])
    const cell = record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)])

    const workbook = await readXls(
      buildXls(
        [{ name: 'Sheet1', records: [record(0x009d, [3, 0]), cell] }],
        { globals: [filterDatabase(1)] },
      ),
    )
    expect(workbook.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 10, c2: 3 }])

    const noFilterInfo = await readXls(
      buildXls([{ name: 'Sheet1', records: [cell] }], { globals: [filterDatabase(1)] }),
    )
    expect(noFilterInfo.sheets[0].autoFilters).toBeUndefined()

    const otherSheet = await readXls(
      buildXls(
        [{ name: 'Sheet1', records: [record(0x009d, [3, 0]), cell] }],
        { globals: [filterDatabase(2)] },
      ),
    )
    expect(otherSheet.sheets[0].autoFilters).toBeUndefined()
  })

  it('reads legacy cell comments with author and text', async () => {
    const object = (id: number) =>
      record(0x005d, [
        ...u16(0x15),
        ...u16(0x12),
        ...u16(0x19),
        ...u16(id),
        ...u16(0x6011),
      ])
    const txo = (text: string) =>
      record(0x01b6, [
        0x12,
        0x02,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        ...u16(text.length),
        0,
        0,
        0,
        0,
      ])
    const note = (row: number, column: number, id: number, author: string) =>
      record(0x001c, [
        ...u16(row),
        ...u16(column),
        ...u16(2),
        ...u16(id),
        ...u16(author.length),
        1,
        ...Array.from(author).flatMap((character) => [character.charCodeAt(0), 0]),
      ])
    const letters = (text: string) => Array.from(text, (character) => character.charCodeAt(0))
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            object(7),
            txo('Hello world'),
            record(CONTINUE, [0, ...letters('Hello ')]),
            record(CONTINUE, [0, ...letters('world')]),
            note(0, 1, 7, 'Ada'),
            note(2, 2, 99, 'Grace'),
            object(8),
            txo('   '),
            record(CONTINUE, [0, 32, 32, 32]),
            note(3, 0, 8, 'Empty'),
            object(9),
            txo('Grace:\nReview this'),
            record(CONTINUE, [0, ...letters('Grace:\nReview this')]),
            note(4, 2, 9, 'Grace'),
          ],
        },
      ]),
    )

    const comments = workbook.sheets[0].comments
    expect(comments?.size).toBe(2)
    expect(comments?.get(cellKey(1, 2))).toEqual({ text: 'Hello world', author: 'Ada' })
    expect(comments?.get(cellKey(5, 3))).toEqual({ text: 'Review this', author: 'Grace' })
  })

  it('reads records after the old 500,000-record cap', async () => {
    const blank = record(0x0201, [0, 0, 0, 0, 0, 0])
    const records = new Array<Uint8Array>(500_000).fill(blank)
    records.push(record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(99)]))
    const workbook = await readXls(buildXls([{ name: 'Sheet1', records }]))
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('99')
  })
})
describe("a legacy workbook's appearance", () => {
  it("shows a legacy workbook's number formats", async () => {
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(45672)])],
          },
        ],
        {
          globals: [
            // ifmt 164, which the file defines as a date
            record(0x041e, [164, 0, 10, 0, 0, ...Uint8Array.from('yyyy-mm-dd', (c) => c.charCodeAt(0))]),
            // one XF: font 0, format 164
            record(0x00e0, [0, 0, 164, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
          ],
        },
      ),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('2025-01-15')
  })

  it("shows built-in legacy format 14 as a short date", async () => {
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(44927)])],
          },
        ],
        { globals: [record(0x00e0, [0, 0, 14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])] },
      ),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1/1/2023')
  })

  it('shows a non-finite number in a date-formatted cell without crashing', async () => {
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(Number.NaN)])],
          },
        ],
        {
          globals: [
            record(0x041e, [164, 0, 10, 0, 0, ...Uint8Array.from('yyyy-mm-dd', (c) => c.charCodeAt(0))]),
            record(0x00e0, [0, 0, 164, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
          ],
        },
      ),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('NaN')
  })

  it("uses font index 5 after the reserved font slot", async () => {
    const font = (weight: number, height: number) =>
      record(0x0031, [
        ...u16(height),
        ...u16(0),
        ...u16(32767),
        ...u16(weight),
        ...u16(0),
        0,
        2,
        0,
        0,
        5,
        0,
        ...Uint8Array.from('Arial', (character) => character.charCodeAt(0)),
      ])
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)])],
          },
        ],
        {
          globals: [
            font(400, 200),
            font(400, 200),
            font(400, 200),
            font(400, 200),
            font(700, 240),
            record(0x00e0, [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
          ],
        },
      ),
    )

    expect(workbook.styles[0].bold).toBe(true)
    expect(workbook.styles[0].size).toBe(12)
    expect(workbook.styles[0].family).toBe('Arial')
  })

  it("reads the four legacy border sides from the XF border fields", async () => {
    const lines = 1 | (2 << 4) | (3 << 8) | (4 << 12) | (2 << 16) | (4 << 23)
    const colours = 3 | (5 << 7)
    const xf = [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(lines >>> 0),
      ...u32(colours >>> 0),
      0, 0,
    ]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)])],
          },
        ],
        { globals: [record(0x00e0, xf)] },
      ),
    )

    const border = workbook.styles[0].border
    expect(border.left).toEqual({ color: 'rgb(255, 0, 0)', width: 1 })
    expect(border.right).toEqual({ color: 'rgb(0, 0, 255)', width: 2 })
    expect(border.top).toEqual({ color: 'rgb(0, 255, 0)', width: 1, dash: 'dashed' })
    expect(border.bottom).toEqual({ color: 'rgb(255, 255, 0)', width: 1, dash: 'dotted' })
  })

  it("uses the sheet's default row height for rows without a ROW record", async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [record(0x0225, [0, 0, ...u16(300)])],
        },
      ]),
    )

    expect(workbook.sheets[0].rowHeights[1]).toBe(20)
  })

  it("fills a legacy cell with the solid fill its XF names", async () => {
    // One BIFF8 XF: solid pattern (bits 26-31 of the bytes at 14-17), pattern
    // colour index 22 (0x16), background index 31 (0x1f).
    const xf = [0, 0, 164, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x04, 0x96, 0x0f]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)])],
          },
        ],
        { globals: [record(0x00e0, xf)] },
      ),
    )

    expect(workbook.styles[0].fill).toBe('rgb(192, 192, 192)')
  })

  it('draws a patterned cell in a legacy workbook', async () => {
    const fillColours = 9 << 26
    const xf = [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(0),
      ...u32(fillColours),
      ...u16((11 << 7) | 10),
    ]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(7)])],
          },
        ],
        { globals: [record(0x00e0, xf)] },
      ),
    )
    const sheet = workbook.sheets[0]
    const cell = sheet.cells.get(cellKey(1, 1))!
    const style = workbook.styles[cell.style]!

    expect(cell.display).toBe('7')
    expect(style.fill).toBe('rgb(0, 255, 0)')
    expect(style.fillPattern).toEqual({
      kind: 'darkGrid',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 255, 0)',
    })
  })

  it('keeps a legacy cell readable with an unknown or missing pattern colour', async () => {
    const unknownXf = [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(0),
      ...u32(19 << 26),
      ...u16(10),
    ]
    const missingXf = [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(0),
      ...u32(9 << 26),
      ...u16(11 << 7),
    ]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [
              record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(7)]),
              record(NUMBER, [1, 0, 0, 0, 1, 0, ...double(8)]),
            ],
          },
        ],
        { globals: [record(0x00e0, unknownXf), record(0x00e0, missingXf)] },
      ),
    )
    const sheet = workbook.sheets[0]

    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('7')
    expect(workbook.styles[0].fillPattern).toBeUndefined()
    expect(workbook.styles[0].fill).toBe('rgb(255, 0, 0)')
    expect(sheet.cells.get(cellKey(2, 1))?.display).toBe('8')
    expect(workbook.styles[1].fill).toBe('rgb(0, 255, 0)')
    expect(workbook.styles[1].fillPattern).toEqual({
      kind: 'darkGrid',
      foreground: 'rgb(192, 192, 192)',
      background: 'rgb(0, 255, 0)',
    })
  })

  it('resolves an XF fill and border with a palette that follows it', async () => {
    // The XF uses pattern colour index 10 with a thin top border in index 11.
    const lines = 1 << 8
    const colours = (1 << 26) | (11 << 7) | 11
    const xf = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(lines), ...u32(colours), ...u16(10)]
    const palette = record(0x0092, [
      ...u16(4),
      0, 0, 0, 0,
      0, 0, 0, 0,
      255, 255, 255, 0,
      192, 192, 192, 0,
    ])
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)])],
          },
        ],
        { globals: [record(0x00e0, xf), palette] },
      ),
    )

    expect(workbook.styles[0].fill).toBe('rgb(255, 255, 255)')
    expect(workbook.styles[0].border.top).toEqual({ color: 'rgb(192, 192, 192)', width: 1 })
  })

  it("paints a MULBLANK range with the style its blanks name", async () => {
    const xf = [0, 0, 164, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x04, 0x96, 0x0f]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(0x00be, [0, 0, 1, 0, 0, 0, 0, 0, 2, 0])],
          },
        ],
        { globals: [record(0x00e0, xf)] },
      ),
    )

    const painted = workbook.sheets[0].painted
    expect(painted.get(cellKey(1, 2))).toBe(0)
    expect(painted.get(cellKey(1, 3))).toBe(0)
    expect(painted.get(cellKey(1, 1))).toBeUndefined()
  })

  it("paints a row's empty cells with the row default style", async () => {
    const xf = [0, 0, 164, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x04, 0x96, 0x0f]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [record(0x0208, [0, 0, 0, 0, 3, 0, 255, 0, 0, 0, 0, 0, 0x80, 0, 0, 0])],
          },
        ],
        { globals: [record(0x00e0, xf)] },
      ),
    )

    const painted = workbook.sheets[0].painted
    expect(painted.get(cellKey(1, 1))).toBe(0)
    expect(painted.get(cellKey(1, 2))).toBe(0)
    expect(painted.get(cellKey(1, 3))).toBe(0)
    expect(painted.get(cellKey(1, 4))).toBeUndefined()
  })

  it("does not stretch a legacy sheet to the sentinel 257th column", async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            record(0x007d, [0, 0, ...u16(256), ...u16(2952), ...u16(15), ...u16(0), ...u16(0)]),
            record(NUMBER, [0, 0, 0, 0, 0, 0, ...double(1)]),
          ],
        },
      ]),
    )

    const sheet = workbook.sheets[0]
    expect(sheet.columnCount).toBe(26)
    expect(sheet.columnWidths[1]).toBeGreaterThan(0)
  })

  it('refuses a legacy merged range larger than the cell limit', async () => {
    await expect(
      readXls(
        buildXls([
          {
            name: 'Sheet1',
            records: [
              record(MERGEDCELLS, [
                ...u16(1),
                ...u16(0),
                ...u16(65535),
                ...u16(0),
                ...u16(16383),
              ]),
            ],
          },
        ]),
      ),
    ).rejects.toThrow(/cell limit/)
  })

  it("shows a legacy workbook's merged range and frozen rows", async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            // one range: rows 0 to 1, columns 0 to 2
            record(MERGEDCELLS, [1, 0, ...u16(0), ...u16(1), ...u16(0), ...u16(2)]),
            // window with the frozen bit, then a pane of one column and two rows
            record(0x023e, [0x08, 0]),
            record(0x0041, [1, 0, 2, 0, 2, 0, 0, 0, 0, 0]),
          ],
        },
      ]),
    )

    expect(workbook.sheets[0].merges).toEqual([{ r1: 1, c1: 1, r2: 2, c2: 3 }])
    expect(workbook.sheets[0].frozen).toEqual({ rows: 2, columns: 1 })
  })
})
describe('a legacy sheet that hides a row and a column', () => {
  it('reports both', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            // COLINFO: column 1 hidden, 20 characters wide
            record(0x007d, [1, 0, 1, 0, 20, 0, 0, 0, 1, 0, 0, 0]),
            // ROW: row 1 with the fDyZero bit set
            record(0x0208, [1, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 0x20, 0, 0, 0]),
          ],
        },
      ]),
    )

    expect(workbook.sheets[0].hiddenRows).toEqual([2])
    expect(workbook.sheets[0].hiddenColumns).toEqual([2])
  })
})

describe('a legacy sheet view', () => {
  const sheetExt = (
    icv: number,
    optional?: { icv12?: number; type?: number; value?: number; tint?: number },
  ) => {
    const data = [
      ...u16(0x0862),
      ...u16(0),
      ...new Array<number>(8).fill(0),
      ...u32(optional ? 0x28 : 20),
      ...u32(icv),
    ]
    if (optional) {
      data.push(
        ...u32((optional.icv12 ?? icv) & 0x7f),
        ...u32(optional.type ?? 0),
        ...u32(optional.value ?? 0),
        ...double(optional.tint ?? 0),
      )
    }
    return record(0x0862, data)
  }

  const themeRecord = (zip?: Uint8Array) =>
    record(0x0896, [
      ...u16(0x0896),
      ...u16(0),
      ...new Array<number>(8).fill(0),
      ...u32(zip ? 0 : 124226),
      ...(zip ?? []),
    ])

  const customTheme = (accent3 = '123456') =>
    '<?xml version="1.0"?>' +
    '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements>' +
    '<a:clrScheme name="Custom">' +
    '<a:dk1><a:srgbClr val="000000"/></a:dk1>' +
    '<a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>' +
    '<a:dk2><a:srgbClr val="111111"/></a:dk2>' +
    '<a:lt2><a:srgbClr val="EEEEEE"/></a:lt2>' +
    '<a:accent1><a:srgbClr val="010203"/></a:accent1>' +
    '<a:accent2><a:srgbClr val="040506"/></a:accent2>' +
    `<a:accent3><a:srgbClr val="${accent3}"/></a:accent3>` +
    '<a:accent4><a:srgbClr val="070809"/></a:accent4>' +
    '<a:accent5><a:srgbClr val="0A0B0C"/></a:accent5>' +
    '<a:accent6><a:srgbClr val="0D0E0F"/></a:accent6>' +
    '<a:hlink><a:srgbClr val="101112"/></a:hlink>' +
    '<a:folHlink><a:srgbClr val="131415"/></a:folHlink>' +
    '</a:clrScheme></a:themeElements></a:theme>'

  const windowView = (flags: number, zoom: number) =>
    record(0x023e, [
      ...u16(flags),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(zoom),
      ...u16(0),
      ...u16(0),
    ])

  it('draws a legacy sheet tab in the colour its file gives it', async () => {
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [sheetExt(12)] }]),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(0, 0, 255)')
  })

  it('draws a legacy sheet tab in the optional theme colour', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [sheetExt(0x32, { type: 3, value: 6 })],
        },
      ]),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(165, 165, 165)')
  })

  it('reads a legacy custom theme for a themed tab colour', async () => {
    const workbook = await readXls(
      buildXls(
        [{ name: 'Sheet1', records: [sheetExt(0x32, { type: 3, value: 6 })] }],
        {
          globals: [
            themeRecord(
              buildZip([{ name: 'theme/theme/theme1.xml', data: customTheme() }]),
            ),
          ],
        },
      ),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(18, 52, 86)')
  })

  it('reads the default-theme marker in a legacy Theme record', async () => {
    const workbook = await readXls(
      buildXls(
        [{ name: 'Sheet1', records: [sheetExt(0x32, { type: 3, value: 4 })] }],
        { globals: [themeRecord()] },
      ),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(68, 114, 196)')
  })

  it('falls back to the default theme when a legacy theme cannot be read', async () => {
    const workbook = await readXls(
      buildXls(
        [{ name: 'Sheet1', records: [sheetExt(0x32, { type: 3, value: 6 })] }],
        { globals: [themeRecord(Uint8Array.from([1, 2, 3, 4]))] },
      ),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(165, 165, 165)')
  })

  it('applies the tint on a themed legacy tab colour', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [sheetExt(0x32, { type: 3, value: 6, tint: 0.5 })],
        },
      ]),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(210, 210, 210)')
  })

  it('reads an RGB legacy tab colour from the optional record', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [sheetExt(0x0a, { type: 2, value: 0xff0000c0 })],
        },
      ]),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(192, 0, 0)')
  })

  it('reads an indexed legacy tab colour from the optional record', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [sheetExt(0x0a, { type: 1, value: 4 })],
        },
      ]),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(0, 0, 255)')
  })

  it('keeps the legacy palette colour when the optional colour disagrees', async () => {
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [sheetExt(0x0c, { icv12: 0x0d, type: 3, value: 6 })],
        },
      ]),
    )

    expect(workbook.sheets[0].tabColor).toBe('rgb(0, 0, 255)')
  })

  it('leaves a legacy sheet tab uncoloured when the file gives none', async () => {
    const explicit = await readXls(
      buildXls([{ name: 'Sheet1', records: [sheetExt(0x7f)] }]),
    )
    const optionalUnset = await readXls(
      buildXls([{ name: 'Sheet1', records: [sheetExt(0x7f, { type: 4, value: 0 })] }]),
    )
    const absent = await readXls(buildXls([{ name: 'Sheet1', records: [] }]))

    expect(explicit.sheets[0].tabColor).toBeNull()
    expect(optionalUnset.sheets[0].tabColor).toBeNull()
    expect(absent.sheets[0].tabColor).toBeNull()
  })

  it('marks a protected legacy sheet with a lock', async () => {
    const locked = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x0012, [1, 0])] }]),
    )
    const open = await readXls(buildXls([{ name: 'Sheet1', records: [] }]))

    expect(locked.sheets[0].protected).toBe(true)
    expect(open.sheets[0].protected).toBe(false)
  })

  it('hides the gridlines a legacy sheet hides', async () => {
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [windowView(0x00, 0)] }]),
    )

    expect(workbook.sheets[0].gridlines).toBe(false)
  })

  it('opens a legacy sheet at the zoom its file saves', async () => {
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [windowView(0x02, 125)] }]),
    )

    expect(workbook.sheets[0].gridlines).toBe(true)
    expect(workbook.sheets[0].zoom).toBe(1.25)
  })

  it('keeps the default gridlines and zoom when a legacy view omits them', async () => {
    const absent = await readXls(buildXls([{ name: 'Sheet1', records: [] }]))
    const defaultZoom = await readXls(
      buildXls([{ name: 'Sheet1', records: [windowView(0x02, 0)] }]),
    )

    expect(absent.sheets[0].gridlines).toBe(true)
    expect(absent.sheets[0].zoom).toBe(1)
    expect(defaultZoom.sheets[0].gridlines).toBe(true)
    expect(defaultZoom.sheets[0].zoom).toBe(1)
  })
})

describe('pictures in a legacy workbook', () => {
  const PNG = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    (character) => character.charCodeAt(0),
  )

  function escher(type: number, body: Uint8Array | number[], ver = 0, instance = 0): Uint8Array {
    const data = body instanceof Uint8Array ? body : Uint8Array.from(body)
    const out = new Uint8Array(8 + data.length)
    const vi = ((instance & 0xfff) << 4) | (ver & 0xf)
    out[0] = vi & 0xff
    out[1] = (vi >> 8) & 0xff
    out[2] = type & 0xff
    out[3] = (type >> 8) & 0xff
    out[4] = data.length & 0xff
    out[5] = (data.length >> 8) & 0xff
    out[6] = (data.length >> 16) & 0xff
    out[7] = (data.length >>> 24) & 0xff
    out.set(data, 8)
    return out
  }

  function bse(blip: Uint8Array): Uint8Array {
    const body = new Uint8Array(36 + 8 + 16 + 1 + blip.length)
    body[0] = 6
    body[1] = 6
    body[18] = 0xff
    body.set(u32(16 + 1 + blip.length), 20)
    body.set(u32(1), 24)
    body[37] = 0x6e
    body[38] = 0x1e
    body[39] = 0xf0
    body.set(u32(16 + 1 + blip.length), 40)
    body[60] = 0xff
    body.set(blip, 61)
    return escher(0xf007, body, 2, 6)
  }

  it('reads an anchored PNG picture and reports an unsupported one', async () => {
    const dgg = escher(0xf000, escher(0xf001, concat([
      bse(PNG),
      bse(Uint8Array.from([1, 2, 3, 4])),
    ]), 0xf, 2), 0xf, 0)
    const pngAnchor = escher(0xf004, concat([
      escher(0xf00b, [4, 0x41, 1, 0, 0, 0, 5, 0xc1, 1, 0, 0, 0], 3, 2),
      escher(0xf010, [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2, 2, 0, 0, 0], 0, 0),
    ]), 0xf, 0)
    const secondAnchor = escher(0xf004, concat([
      escher(0xf00b, [4, 0x41, 2, 0, 0, 0], 3, 1),
      escher(0xf010, [2, 0, 2, 0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 3, 0, 0, 0], 0, 0),
    ]), 0xf, 0)
    const drawing = escher(0xf002, concat([
      escher(0xf008, [1, 0, 0, 0, 0, 0, 0, 0], 0, 1),
      escher(0xf003, concat([pngAnchor, secondAnchor]), 0xf, 0),
    ]), 0xf, 2)
    const split = Math.floor(drawing.length / 2)
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [
              record(0x00ec, drawing.subarray(0, split)),
              record(CONTINUE, drawing.subarray(split)),
            ],
          },
        ],
        {
          globals: [
            record(0x00eb, dgg.subarray(0, 20)),
            record(CONTINUE, dgg.subarray(20)),
          ],
        },
      ),
    )

    const images = workbook.sheets[0].images
    expect(images).toHaveLength(2)
    expect(images[0]).toEqual({
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 144,
      height: 48,
      src: `data:image/png;base64,${btoa(String.fromCharCode(...PNG))}`,
      crop: null,
      order: 0,
    })
    expect(images[1].src).toBeNull()
    expect(images[1].fromColumn).toBe(3)
    expect(images[1].fromRow).toBe(2)
  })

  it('reads a picture inside an overlong Escher container slice', async () => {
    const anchor = escher(0xf004, concat([
      escher(0xf00b, [4, 0x41, 1, 0, 0, 0, 5, 0xc1, 1, 0, 0, 0], 3, 2),
      escher(0xf010, [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2, 2, 0, 0, 0], 0, 0),
    ]), 0xf, 0)
    const drawing = escher(0xf002, concat([
      escher(0xf008, [1, 0, 0, 0, 0, 0, 0, 0], 0, 1),
      escher(0xf003, anchor, 0xf, 0),
    ]), 0xf, 2)
    drawing.set(u32(drawing.length + 200), 4)
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x00ec, drawing)] }], {
        globals: [record(0x00eb, escher(0xf000, escher(0xf001, bse(PNG), 0xf, 2), 0xf, 0))],
      }),
    )

    const images = workbook.sheets[0].images
    expect(images).toHaveLength(1)
    expect(images[0].fromColumn).toBe(1)
    expect(images[0].fromRow).toBe(1)
    expect(images[0].src?.startsWith('data:image/png;base64,')).toBe(true)
  })
})

describe('shapes in a legacy workbook', () => {
  function escher(type: number, body: Uint8Array | number[], ver = 0, instance = 0): Uint8Array {
    const data = body instanceof Uint8Array ? body : Uint8Array.from(body)
    const out = new Uint8Array(8 + data.length)
    const vi = ((instance & 0xfff) << 4) | (ver & 0xf)
    out[0] = vi & 0xff
    out[1] = (vi >> 8) & 0xff
    out[2] = type & 0xff
    out[3] = (type >> 8) & 0xff
    out[4] = data.length & 0xff
    out[5] = (data.length >> 8) & 0xff
    out[6] = (data.length >> 16) & 0xff
    out[7] = (data.length >>> 24) & 0xff
    out.set(data, 8)
    return out
  }

  const rootGroup = () =>
    escher(
      0xf004,
      concat([
        escher(0xf009, new Array<number>(16).fill(0), 1, 0),
        escher(0xf00a, [...u32(1024), ...u32(5)], 2, 0),
      ]),
      0xf,
      0,
    )

  const drawingWith = (body: Uint8Array) =>
    escher(
      0xf002,
      concat([
        escher(0xf008, [1, 0, 0, 0, 0, 0, 0, 0], 0, 1),
        body,
      ]),
      0xf,
      0,
    )

  const shapeOptions = (entries: [number, number][], complex: Uint8Array[] = []) =>
    concat([
      Uint8Array.from(entries.flatMap(([id, value]) => [...u16(id), ...u32(value)])),
      ...complex,
    ])

  const patternShape = (entries: [number, number][], complex: Uint8Array[] = []) =>
    escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1026), ...u32(0xa00)], 2, 1),
        escher(0xf00b, shapeOptions(entries, complex), 3, entries.length),
        escher(0xf010, [0, 0, 1, 0, 0x50, 0x01, 12, 0, 0, 0, 3, 0, 0x10, 0x01, 17, 0, 0, 0], 0, 0),
        escher(0xf011, [], 0, 0),
      ]),
      0xf,
      0,
    )

  const patternOptions = (fillBlip?: number): [number, number][] => [
    [0x0180, 1],
    [0x0181, 0x0800000c],
    [0x0183, 0x0800000a],
    ...(fillBlip === undefined ? [] : [[0x0186, fillBlip] as [number, number]]),
    [0x01c0, 0x08000008],
    [0x01cb, 19050],
  ]

  const patternDib = (
    rows: string[],
    paletteOrder: 'whiteFirst' | 'blackFirst' = 'whiteFirst',
    bitCount = 1,
  ) => {
    const width = rows[0]?.length ?? 0
    const height = rows.length
    const rowBytes = Math.ceil((width * bitCount) / 32) * 4
    const dib = new Uint8Array(40 + 8 + rowBytes * height)
    const view = new DataView(dib.buffer)
    view.setUint32(0, 40, true)
    view.setInt32(4, width, true)
    view.setInt32(8, height, true)
    view.setUint16(12, 1, true)
    view.setUint16(14, bitCount, true)
    view.setUint32(16, 0, true)
    view.setUint32(20, rowBytes * height, true)
    view.setUint32(32, 2, true)
    const black = [0, 0, 0, 0]
    const white = [255, 255, 255, 0]
    dib.set(paletteOrder === 'whiteFirst' ? white : black, 40)
    dib.set(paletteOrder === 'whiteFirst' ? black : white, 44)
    const foregroundIndex = paletteOrder === 'whiteFirst' ? 1 : 0
    for (let y = 0; y < height; y += 1) {
      const row = rows[y] ?? ''
      const start = 40 + 8 + (height - 1 - y) * rowBytes
      for (let x = 0; x < width; x += 1) {
        const bit = row[x] === '1' ? foregroundIndex : 1 - foregroundIndex
        if (bit === 1) dib[start + (x >> 3)]! |= 1 << (7 - (x & 7))
      }
    }
    return dib
  }

  const patternBlip = (dib: Uint8Array) => {
    const payload = new Uint8Array(16 + 1 + dib.length)
    payload.fill(0xab, 0, 16)
    payload[16] = 0xff
    payload.set(dib, 17)
    const record = new Uint8Array(8 + payload.length)
    const vi = 0x7a8 << 4
    record[0] = vi & 0xff
    record[1] = (vi >> 8) & 0xff
    record[2] = 0x1f
    record[3] = 0xf0
    record.set(u32(payload.length), 4)
    record.set(payload, 8)
    return record
  }

  const patternBse = (blip: Uint8Array) => {
    const body = new Uint8Array(36 + blip.length)
    body[0] = 7
    body[1] = 7
    body.set(blip, 36)
    return escher(0xf007, body, 2, 6)
  }

  const patternDrawingGroup = (blips: Uint8Array[]) =>
    record(
      0x00eb,
      escher(0xf000, escher(0xf001, concat(blips), 0xf, blips.length), 0xf, 0),
    )

  const shapeTextRecords = () => {
    const object = [0x15, 0, 0x12, 0, 0, 0, 2, 0, 0, 0]
    const txo = new Array<number>(16).fill(0)
    txo[10] = 8
    const caption = Uint8Array.from('Button 2', (character) => character.charCodeAt(0))
    return [record(0x005d, object), record(0x01b6, txo), record(CONTINUE, [0, ...caption])]
  }

  it("draws a legacy shape's stored pattern bitmap", async () => {
    const rows = [
      '10000001',
      '01000010',
      '00100100',
      '00011000',
      '00011000',
      '00100100',
      '01000010',
      '10000001',
    ]
    for (const palette of ['whiteFirst', 'blackFirst'] as const) {
      const drawing = drawingWith(
        escher(0xf003, concat([rootGroup(), patternShape(patternOptions(1))]), 0xf, 0),
      )
      const workbook = await readXls(
        buildXls(
          [
            {
              name: 'Sheet1',
              records: [record(0x00ec, drawing), ...shapeTextRecords()],
            },
          ],
          { globals: [patternDrawingGroup([patternBse(patternBlip(patternDib(rows, palette)))])] },
        ),
      )
      const shape = workbook.sheets[0].shapes[0]!

      expect(shape.kind).toBe('rectangle')
      expect(shape.fill).toBe('rgb(255, 0, 0)')
      expect(shape.fillPattern).toEqual({
        kind: 'bitmap',
        foreground: 'rgb(0, 0, 255)',
        background: 'rgb(255, 0, 0)',
        bitmap: { width: 8, height: 8, rows },
      })
      expect(shape.line).toEqual({ color: 'rgb(0, 0, 0)', width: 2 })
      expect(shape.text?.value).toBe('Button 2')
    }
  })

  it('reads an inline pattern bitmap carried by a legacy shape', async () => {
    const rows = ['1000', '0100', '0010', '0001']
    const blip = patternBlip(patternDib(rows))
    const drawing = drawingWith(
      escher(
        0xf003,
        concat([
          rootGroup(),
          patternShape(
            [...patternOptions(), [0x8186, blip.length]],
            [blip],
          ),
        ]),
        0xf,
        0,
      ),
    )
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x00ec, drawing)] }]),
    )

    expect(workbook.sheets[0].shapes[0]?.fillPattern).toEqual({
      kind: 'bitmap',
      foreground: 'rgb(0, 0, 255)',
      background: 'rgb(255, 0, 0)',
      bitmap: { width: 4, height: 4, rows },
    })
  })

  it('falls back when a legacy shape pattern bitmap cannot be read', async () => {
    const rows = ['10', '01']
    const cases: { globals: Uint8Array[] | undefined }[] = [
      { globals: undefined },
      {
        globals: [
          patternDrawingGroup([patternBse(patternBlip(patternDib(rows, 'whiteFirst', 8)))]),
        ],
      },
      {
        globals: [
          patternDrawingGroup([
            patternBse(patternBlip(patternDib([`1${'0'.repeat(64)}`]))),
          ]),
        ],
      },
    ]
    for (const testCase of cases) {
      const drawing = drawingWith(
        escher(0xf003, concat([rootGroup(), patternShape(patternOptions(1))]), 0xf, 0),
      )
      const workbook = await readXls(
        buildXls(
          [
            {
              name: 'Sheet1',
              records: [record(0x00ec, drawing), ...shapeTextRecords()],
            },
          ],
          testCase.globals ? { globals: testCase.globals } : {},
        ),
      )
      const shape = workbook.sheets[0].shapes[0]!

      expect(shape.fillPattern).toEqual({
        kind: 'lightGray',
        foreground: 'rgb(0, 0, 255)',
        background: 'rgb(255, 0, 0)',
      })
      expect(shape.line).toEqual({ color: 'rgb(0, 0, 0)', width: 2 })
      expect(shape.text?.value).toBe('Button 2')
    }
  })

  it('draws an anchored legacy ellipse with its fill and line', async () => {
    const ellipse = escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1029), ...u32(0xa00)], 2, 3),
        escher(
          0xf00b,
          [
            ...u16(0x0181),
            ...u32(0x00bd814f),
            ...u16(0x01c0),
            ...u32(0x008a5d38),
            ...u16(0x01cb),
            ...u32(25400),
          ],
          3,
          3,
        ),
        escher(0xf010, [0, 0, 1, 0, 0x50, 0x01, 12, 0, 0, 0, 3, 0, 0x10, 0x01, 17, 0, 0, 0], 0, 0),
        escher(0xf011, [], 0, 0),
      ]),
      0xf,
      0,
    )
    const drawing = drawingWith(escher(0xf003, concat([rootGroup(), ellipse]), 0xf, 0))
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x00ec, drawing)] }]),
    )
    const shapes = workbook.sheets[0].shapes

    expect(shapes).toHaveLength(1)
    expect(shapes[0].kind).toBe('ellipse')
    expect(shapes[0].x).toBe(127.5)
    expect(shapes[0].y).toBe(288)
    expect(shapes[0].width).toBe(186)
    expect(shapes[0].height).toBe(120)
    expect(shapes[0].fill).toBe('rgb(79, 129, 189)')
    expect(shapes[0].line).toEqual({ color: 'rgb(56, 93, 138)', width: expect.closeTo(2.6667, 3) })
    expect(workbook.sheets[0].skippedShapes).toBe(0)
  })

  it('draws a patterned legacy shape', async () => {
    const group = escher(
      0xf004,
      concat([
        escher(0xf009, [...u32(0), ...u32(0), ...u32(200), ...u32(100)], 1, 0),
        escher(0xf00a, [...u32(1035), ...u32(0x201)], 2, 0),
        escher(0xf00b, [...u16(0x0380)], 3, 0),
        escher(0xf010, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0], 0, 0),
      ]),
      0xf,
      0,
    )
    const control = escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1026), ...u32(0xa02)], 2, 201),
        escher(
          0xf00b,
          [
            ...u16(0x0180),
            ...u32(1),
            ...u16(0x0181),
            ...u32(0x000000ff),
            ...u16(0x0183),
            ...u32(0x00ff0000),
            ...u16(0x01c0),
            ...u32(0x08000040),
          ],
          3,
          4,
        ),
        escher(0xf00f, [...u32(0), ...u32(0), ...u32(200), ...u32(100)], 0, 0),
      ]),
      0xf,
      0,
    )
    const drawing = drawingWith(
      escher(
        0xf003,
        concat([rootGroup(), escher(0xf003, concat([group, control]), 0xf, 0)]),
        0xf,
        0,
      ),
    )
    const object = [0x15, 0, 0x12, 0, 0, 0, 2, 0, 0, 0]
    const txo = new Array<number>(16).fill(0)
    txo[10] = 8
    const caption = Uint8Array.from('Button 2', (character) => character.charCodeAt(0))
    const workbook = await readXls(
      buildXls([
        {
          name: 'Sheet1',
          records: [
            record(0x00ec, drawing),
            record(0x005d, object),
            record(0x01b6, txo),
            record(CONTINUE, [0, ...caption]),
          ],
        },
      ]),
    )
    const shapes = workbook.sheets[0].shapes

    expect(shapes).toHaveLength(1)
    expect(shapes[0].kind).toBe('rectangle')
    expect(shapes[0].x).toBe(0)
    expect(shapes[0].y).toBe(0)
    expect(shapes[0].width).toBe(192)
    expect(shapes[0].height).toBe(48)
    expect(shapes[0].fill).toBe('rgb(0, 0, 255)')
    expect(shapes[0].fillPattern).toEqual({
      kind: 'lightGray',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 0, 255)',
    })
    expect(shapes[0].line).toEqual({ color: 'rgb(0, 0, 0)', width: 1 })
    expect(shapes[0].text?.value).toBe('Button 2')
  })

  it('does not count a picture-frame container as a skipped shape', async () => {
    const frame = escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1030), ...u32(0xa00)], 2, 75),
        escher(0xf00b, [...u16(0x0104), ...u32(1)], 3, 1),
        escher(0xf010, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 0, 0),
      ]),
      0xf,
      0,
    )
    const drawing = drawingWith(escher(0xf003, concat([rootGroup(), frame]), 0xf, 0))
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x00ec, drawing)] }]),
    )

    expect(workbook.sheets[0].shapes).toEqual([])
    expect(workbook.sheets[0].skippedShapes).toBe(0)
  })

  it('records file drawing order across a picture frame and a shape', async () => {
    const frame = escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1029), ...u32(0xa00)], 2, 75),
        escher(0xf00b, [...u16(0x0104), ...u32(1)], 3, 1),
        escher(0xf010, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 0, 0),
      ]),
      0xf,
      0,
    )
    const ellipse = escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1030), ...u32(0xa00)], 2, 3),
        escher(0xf010, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 0, 0),
      ]),
      0xf,
      0,
    )
    const drawing = drawingWith(escher(0xf003, concat([rootGroup(), frame, ellipse]), 0xf, 0))
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x00ec, drawing)] }]),
    )

    expect(workbook.sheets[0].images[0].order).toBeLessThan(
      workbook.sheets[0].shapes[0].order!,
    )
  })

  it('draws a freeform custom shape from its vertices and segments', async () => {
    const vertices = [
      ...u16(4),
      0, 2, 8, 0,
      ...u32(0), ...u32(0),
      ...u32(50), ...u32(0),
      ...u32(100), ...u32(50),
      ...u32(100), ...u32(100),
    ]
    const segments = [
      ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u16(1), ...u16(1), ...u16(1), ...u16(0x8000),
    ]
    const options = [
      ...u16(0x0140), ...u32(0),
      ...u16(0x0141), ...u32(0),
      ...u16(0x0142), ...u32(100),
      ...u16(0x0143), ...u32(100),
      ...u16(0x8145), ...u32(vertices.length),
      ...u16(0x8146), ...u32(segments.length),
      ...u16(0x01c0), ...u32(0x008a5d38),
      ...u16(0x01cb), ...u32(19050),
      ...vertices,
      ...segments,
    ]
    const path = escher(
      0xf004,
      concat([
        escher(0xf00a, [...u32(1030), ...u32(0xa00)], 2, 0),
        escher(0xf00b, options, 3, 8),
        escher(0xf010, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 0, 0),
      ]),
      0xf,
      0,
    )
    const drawing = drawingWith(escher(0xf003, concat([rootGroup(), path]), 0xf, 0))
    const workbook = await readXls(
      buildXls([{ name: 'Sheet1', records: [record(0x00ec, drawing)] }]),
    )
    const shape = workbook.sheets[0].shapes[0]

    expect(shape.kind).toBe('path')
    expect(shape.width).toBe(96)
    expect(shape.height).toBe(24)
    expect(shape.path).toEqual([
      { type: 'move', x: 0, y: 0 },
      { type: 'line', x: 48, y: 0 },
      { type: 'line', x: 96, y: 12 },
      { type: 'line', x: 96, y: 24 },
    ])
    expect(shape.line).toEqual({ color: 'rgb(56, 93, 138)', width: 2 })
  })

  it('draws a legacy bar chart from its chart substream', async () => {
    const escher = (ver: number, instance: number, type: number, body: number[]) => [
      ...u16((ver & 0x0f) | (instance << 4)),
      ...u16(type),
      ...u32(body.length),
      ...body,
    ]
    const anchorBody = [
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u16(4),
      ...u16(0),
      ...u16(6),
      ...u16(0),
    ]
    const chartShape = escher(0x0f, 0, 0xf004, [
      ...escher(2, 201, 0xf00a, [...u32(0x401), ...u32(0xa00)]),
      ...escher(0, 0, 0xf010, anchorBody),
    ])
    const drawing = escher(0x0f, 0, 0xf002, [
      ...escher(0x0f, 0, 0xf003, chartShape),
    ])
    const linked = (linkType: number, range: number[]) =>
      record(0x1051, [
        linkType,
        2,
        ...u16(0),
        ...u16(0),
        ...u16(11),
        0x3b,
        0,
        0,
        ...range,
      ])
    const seriesName = 'Values'
    const chartRecords = [
      record(BOF, [...u16(0x0600), ...u16(0x0020), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      record(0x1003, [...u16(1), ...u16(1), ...u16(3), ...u16(3), ...u16(1), ...u16(0)]),
      record(0x100d, [
        ...u16(0),
        seriesName.length,
        1,
        ...[...seriesName].flatMap((character) => u16(character.charCodeAt(0))),
      ]),
      linked(1, [0, 0, 2, 0, 1, 0, 1, 0]),
      linked(2, [0, 0, 2, 0, 0, 0, 0, 0]),
      record(0x1017, [...u16(0), ...u16(150), ...u16(0)]),
      record(EOF, []),
    ]
    const workbook = await readXls(
      buildXls(
        [
          {
            name: 'Sheet1',
            records: [
              record(LABELSST, [...u16(0), ...u16(0), ...u16(0), ...u32(0)]),
              record(LABELSST, [...u16(1), ...u16(0), ...u16(0), ...u32(1)]),
              record(LABELSST, [...u16(2), ...u16(0), ...u16(0), ...u32(2)]),
              record(NUMBER, [...u16(0), ...u16(1), ...u16(0), ...double(10)]),
              record(NUMBER, [...u16(1), ...u16(1), ...u16(0), ...double(20)]),
              record(NUMBER, [...u16(2), ...u16(1), ...u16(0), ...double(30)]),
              record(0x005d, [...u16(0x0015), ...u16(0x0012), ...u16(5), ...u16(1), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
              record(0x00ec, drawing),
              ...chartRecords,
            ],
          },
        ],
        {
          globals: [record(0x0017, [...u16(1), ...u16(0), ...u16(0), ...u16(0)])],
          sst: [[...sstHeader(3), ...sstText('A'), ...sstText('B'), ...sstText('C')]],
        },
      ),
    )
    const sheet = workbook.sheets[0]

    expect(sheet.charts).toHaveLength(1)
    expect(sheet.charts[0]).toMatchObject({
      kind: 'bar',
      series: [[10, 20, 30]],
      names: ['Values'],
      categories: ['A', 'B', 'C'],
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 384,
      height: 144,
    })
    expect(sheet.shapes).toEqual([])
  })

  it('recognizes legacy line, pie, area, scatter and radar plots', () => {
    const record = (id: number) => ({ id, data: new Uint8Array(2) })
    expect(readXlsChart([record(0x1018)], [], 0)?.kind).toBe('line')
    expect(readXlsChart([record(0x1019)], [], 0)?.kind).toBe('pie')
    expect(readXlsChart([record(0x101a)], [], 0)?.kind).toBe('area')
    expect(readXlsChart([record(0x101b)], [], 0)?.kind).toBe('scatter')
    expect(readXlsChart([record(0x103e)], [], 0)?.kind).toBe('radar')
    expect(readXlsChart([record(0x1040)], [], 0)?.kind).toBe('radar')
    expect(readXlsChart([record(0x103f)], [], 0)).toBeNull()
  })

  it('resolves scatter x and y values from numeric cells', () => {
    const sheet = {
      name: 'Sheet1',
      rowCount: 10,
      columnCount: 5,
      cells: new Map([
        [cellKey(1, 1), { type: 'number' as const, value: 1, display: '1', style: 0 }],
        [cellKey(1, 2), { type: 'number' as const, value: 10, display: '10', style: 0 }],
        [cellKey(2, 1), { type: 'number' as const, value: 3, display: '3', style: 0 }],
        [cellKey(2, 2), { type: 'number' as const, value: 20, display: '20', style: 0 }],
        [cellKey(3, 1), { type: 'number' as const, value: 5, display: '5', style: 0 }],
        [cellKey(3, 2), { type: 'number' as const, value: 30, display: '30', style: 0 }],
      ]),
    } as unknown as Parameters<typeof resolveXlsCharts>[1][number]

    const charts = resolveXlsCharts(
      [
        {
          order: 0,
          fromRow: 0,
          fromColumn: 0,
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          source: {
            kind: 'scatter',
            series: [
              {
                name: 'Points',
                values: { sheet: 0, r1: 0, c1: 1, r2: 2, c2: 1 },
                categories: { sheet: 0, r1: 0, c1: 0, r2: 2, c2: 0 },
              },
            ],
          },
        },
      ],
      [sheet],
    )

    expect(charts[0]).toMatchObject({
      kind: 'scatter',
      series: [[10, 20, 30]],
      xValues: [[1, 3, 5]],
      names: ['Points'],
    })
  })

  it('refuses legacy charts with too many series or points', () => {
    const sheetWith = (
      cells: Map<string, { type: 'number'; value: number; display: string; style: number }>,
      rowCount = 100,
    ) =>
      ({
        name: 'Sheet1',
        rowCount,
        columnCount: 26,
        cells,
      }) as unknown as Parameters<typeof resolveXlsCharts>[1][number]
    const oneCell = new Map([
      [cellKey(1, 1), { type: 'number' as const, value: 1, display: '1', style: 0 }],
    ])
    const range = { sheet: 0, r1: 0, c1: 0, r2: 0, c2: 0 }
    const pending = (seriesCount: number) => [
      {
        order: 0,
        fromRow: 0,
        fromColumn: 0,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        source: {
          kind: 'bar' as const,
          series: Array.from({ length: seriesCount }, (_, index) => ({
            name: `S${index}`,
            values: range,
          })),
        },
      },
    ]

    expect(() => resolveXlsCharts(pending(101), [sheetWith(oneCell)])).toThrow(
      /chart series limit/,
    )

    const manyCells = new Map(
      Array.from({ length: 10001 }, (_, index) => [
        cellKey(Math.floor(index / 26) + 1, (index % 26) + 1),
        { type: 'number' as const, value: 1, display: '1', style: 0 },
      ]),
    )
    const manyPoints = [
      {
        ...pending(1)[0]!,
        source: {
          kind: 'bar' as const,
          series: [
            {
              name: 'Values',
              values: { sheet: 0, r1: 0, c1: 0, r2: 999, c2: 25 },
            },
          ],
        },
      },
    ]
    expect(() => resolveXlsCharts(manyPoints, [sheetWith(manyCells, 1000)])).toThrow(
      /chart point limit/,
    )
  })

  it('resolves chart ranges from populated cells without scanning an empty grid', () => {
    const sheet = {
      name: 'Sheet1',
      rowCount: 65536,
      columnCount: 16384,
      cells: new Map([
        [cellKey(1, 1), { type: 'number', value: 7, display: '7', style: 0 }],
        [cellKey(65536, 16384), { type: 'number', value: 42, display: '42', style: 0 }],
      ]),
    } as unknown as Parameters<typeof resolveXlsCharts>[1][number]

    const charts = resolveXlsCharts(
      [
        {
          order: 0,
          fromRow: 0,
          fromColumn: 0,
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          source: {
            kind: 'bar',
            series: [
              {
                name: 'Values',
                values: { sheet: 0, r1: 0, c1: 0, r2: 65535, c2: 16383 },
              },
            ],
          },
        },
      ],
      [sheet],
    )

    expect(charts[0]?.series).toEqual([[7, 42]])
  })
})
