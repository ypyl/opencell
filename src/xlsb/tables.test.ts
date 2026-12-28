import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { tintColor } from '../xlsx/theme'
import {
  buildStyles,
  buildXlsbTable,
  buildXlsbWorkbook,
  cellText,
  record,
  rowRecord,
  sheetRels,
} from '../test/xlsb-builder'

const BEGIN_SHEET_DATA = record(0x0091)
const END_SHEET_DATA = record(0x0092)
const TABLE_REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/table'

function book(table: Uint8Array, styles: Uint8Array) {
  return buildXlsbWorkbook({
    styles,
    sheets: [
      {
        name: 'Table',
        records: [
          BEGIN_SHEET_DATA,
          rowRecord(1),
          cellText(1, 'Name'),
          rowRecord(2),
          cellText(1, 'Ada'),
          END_SHEET_DATA,
        ],
      },
    ],
    parts: {
      'xl/worksheets/_rels/sheet1.bin.rels': sheetRels([
        { id: 'rIdTable', type: TABLE_REL, target: '../tables/table1.bin' },
      ]),
      'xl/tables/table1.bin': table,
    },
  })
}

describe('tables in a binary workbook', () => {
  it('draws a built-in table style from a binary workbook', async () => {
    const bytes = book(
      buildXlsbTable({
        range: { r1: 1, r2: 6, c1: 1, c2: 3 },
        styleName: 'TableStyleMedium3',
        stripes: true,
        autoFilter: { r1: 1, r2: 6, c1: 1, c2: 3 },
      }),
      buildStyles({}),
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]
    const table = sheet.tables[0]!

    expect(table).toMatchObject({
      fromRow: 1,
      toRow: 6,
      fromColumn: 1,
      toColumn: 3,
      headerFill: 'rgb(237, 125, 49)',
      headerColor: 'rgb(255, 255, 255)',
      headerBold: true,
      bandFill: tintColor('rgb(237, 125, 49)', 0.8),
      bandAltFill: null,
      banded: true,
      autoFilter: { r1: 1, c1: 1, r2: 6, c2: 3 },
    })
    expect(sheet.autoFilters).toEqual([{ r1: 1, c1: 1, r2: 6, c2: 3 }])
  })

  it('draws a workbook-defined table style from a binary workbook', async () => {
    const bytes = book(
      buildXlsbTable({
        range: { r1: 1, r2: 6, c1: 1, c2: 3 },
        styleName: 'MyStyle',
        stripes: true,
        totalRowCount: 1,
      }),
      buildStyles({
        dxfs: [
          { fill: [10, 20, 30], textColor: [1, 2, 3], border: { top: { style: 1, color: [255, 0, 0] } } },
          {
            fill: [200, 0, 0],
            textColor: [255, 255, 255],
            bold: true,
            align: 'center',
            valign: 'middle',
          },
          { fill: [220, 220, 220] },
          { fill: [240, 240, 240] },
          { fill: [0, 0, 255], textColor: [255, 255, 255], bold: true },
        ],
        tableStyles: {
          styles: [
            {
              name: 'MyStyle',
              elements: [
                { type: 0, dxfId: 0 },
                { type: 1, dxfId: 1 },
                { type: 5, dxfId: 2 },
                { type: 6, dxfId: 3 },
                { type: 2, dxfId: 4 },
              ],
            },
          ],
        },
      }),
    )

    const table = (await readWorkbook(bytes)).sheets[0].tables[0]!

    expect(table).toMatchObject({
      headerFill: 'rgb(200, 0, 0)',
      headerColor: 'rgb(255, 255, 255)',
      headerBold: true,
      headerAlign: 'center',
      headerValign: 'middle',
      bandFill: 'rgb(220, 220, 220)',
      bandAltFill: 'rgb(240, 240, 240)',
      banded: true,
      dataFill: 'rgb(10, 20, 30)',
      dataColor: 'rgb(1, 2, 3)',
      totalRowCount: 1,
      totalFill: 'rgb(0, 0, 255)',
      totalColor: 'rgb(255, 255, 255)',
      totalBold: true,
    })
    expect(table.tableBorder).toMatchObject({
      top: { color: 'rgb(255, 0, 0)', width: 1 },
    })
  })

  it('uses the workbook default table style for a binary table', async () => {
    const bytes = book(
      buildXlsbTable({
        range: { r1: 1, r2: 4, c1: 1, c2: 2 },
        styleName: null,
        stripes: true,
      }),
      buildStyles({ tableStyles: { defaultTableStyle: 'TableStyleMedium2' } }),
    )

    const table = (await readWorkbook(bytes)).sheets[0].tables[0]!

    expect(table.headerFill).toBe('rgb(68, 114, 196)')
    expect(table.headerColor).toBe('rgb(255, 255, 255)')
    expect(table.headerBold).toBe(true)
    expect(table.bandFill).toBe(tintColor('rgb(68, 114, 196)', 0.8))
    expect(table.bandAltFill).toBeNull()
  })

  it('ignores a binary table part it cannot read', async () => {
    const bytes = book(new Uint8Array([0x57, 0x01, 0x7f]), buildStyles({}))

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.tables).toEqual([])
    expect(sheet.cells.size).toBe(2)
  })
})
