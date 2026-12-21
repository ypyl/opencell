import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { conditionalStyle } from '../model/conditional'
import { cellKey } from '../model/types'
import { readXlsx } from './read'
import { DEFAULT_THEME, resolveColor } from './theme'

const sheet = (rules: string, rows: string) =>
  '<?xml version="1.0"?><worksheet>' +
  `<sheetData>${rows}</sheetData>` +
  `<conditionalFormatting sqref="A1:A10">${rules}</conditionalFormatting>` +
  '</worksheet>'

const styleSheet = (dxf: string) =>
  '<?xml version="1.0"?><styleSheet>' +
  '<fonts count="1"><font><sz val="11"/></font></fonts>' +
  '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
  '<borders count="1"><border/></borders>' +
  '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>' +
  `<dxfs count="1">${dxf}</dxfs>` +
  '</styleSheet>'

const redFill = styleSheet('<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>')
const boldFont = styleSheet('<dxf><font><b/><color rgb="FF0000FF"/></font></dxf>')

const numericRows =
  '<row r="1"><c r="A1"><v>20</v></c></row><row r="2"><c r="A2"><v>5</v></c></row>'
const textRows =
  '<row r="1"><c r="A1" t="inlineStr"><is><t>Invoice overdue</t></is></c></row>' +
  '<row r="2"><c r="A2" t="inlineStr"><is><t>Paid</t></is></c></row>'

async function read(rules: string, rows: string, styles = redFill) {
  return readXlsx(
    buildWorkbook([{ name: 'S' }], {
      parts: {
        'xl/worksheets/sheet1.xml': sheet(rules, rows),
        'xl/styles.xml': styles,
      },
    }),
  )
}

describe('reading the conditional rules of a sheet', () => {
  it("styles a cell whose value is above the rule's threshold", async () => {
    const workbook = await read(
      '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="1"><formula>10</formula></cfRule>',
      numericRows,
    )

    const rule = workbook.sheets[0].conditional[0]
    expect(rule.style.fill).toBe('rgb(255, 0, 0)')
    expect(rule.test).toMatchObject({ kind: 'compare', operator: 'greaterThan', value: 10 })
  })

  it('reads a cell-is rule that compares text', async () => {
    const workbook = await read(
      '<cfRule type="cellIs" operator="equal" dxfId="0" priority="1"><formula>"Use"</formula></cfRule>',
      textRows,
    )

    expect(workbook.sheets[0].conditional[0].test).toEqual({
      kind: 'compare',
      operator: 'equal',
      value: 'Use',
    })
  })

  it('reads a not-equal text rule and unescapes doubled quotes', async () => {
    const workbook = await read(
      '<cfRule type="cellIs" operator="notEqual" dxfId="0" priority="1"><formula>"Don""t Use"</formula></cfRule>',
      textRows,
    )

    expect(workbook.sheets[0].conditional[0].test).toEqual({
      kind: 'compare',
      operator: 'notEqual',
      value: 'Don"t Use',
    })
  })

  it("styles a cell that contains the rule's text", async () => {
    const workbook = await read(
      '<cfRule type="containsText" operator="containsText" text="overdue" dxfId="0" priority="1"><formula>NOT(ISERROR(SEARCH("overdue",A1)))</formula></cfRule>',
      textRows,
      boldFont,
    )

    const rule = workbook.sheets[0].conditional[0]
    expect(rule.test).toMatchObject({ kind: 'text', mode: 'contains', text: 'overdue' })
    expect(rule.style).toMatchObject({ bold: true, color: 'rgb(0, 0, 255)' })
  })

  it('reads a dxf fill from bgColor and its border sides', async () => {
    const dxf = styleSheet(
      '<dxf><fill><patternFill><bgColor rgb="FFFFF2CC"/></patternFill></fill>' +
        '<border><left style="thin"><color rgb="FFFF9900"/></left>' +
        '<right style="thin"><color rgb="FFFF9900"/></right>' +
        '<top style="thin"><color rgb="FFFF9900"/></top>' +
        '<bottom style="thin"><color rgb="FFFF9900"/></bottom></border></dxf>',
    )
    const workbook = await read(
      '<cfRule type="cellIs" operator="notEqual" dxfId="0" priority="1"><formula>""</formula></cfRule>',
      textRows,
      dxf,
    )

    const rule = workbook.sheets[0].conditional[0]
    expect(rule.style.fill).toBe('rgb(255, 242, 204)')
    expect(rule.style.border).toEqual({
      left: { color: 'rgb(255, 153, 0)', width: 1 },
      right: { color: 'rgb(255, 153, 0)', width: 1 },
      top: { color: 'rgb(255, 153, 0)', width: 1 },
      bottom: { color: 'rgb(255, 153, 0)', width: 1 },
    })
  })

  it("gives the lowest value the scale's first colour", async () => {
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="min"/><cfvo type="max"/>' +
        '<color rgb="FFFFFFFF"/><color rgb="FFFF0000"/>' +
        '</colorScale></cfRule>',
      numericRows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0].test
    expect(test.kind).toBe('scale')
    if (test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([5, 20])
    expect(test.stops.map((stop) => stop.color)).toEqual(['rgb(255, 255, 255)', 'rgb(255, 0, 0)'])
  })

  it('resolves theme-tinted colour-scale stop colours', async () => {
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="min"/><cfvo type="max"/>' +
        '<color theme="7" tint="0.59999389629810485"/>' +
        '<color theme="4" tint="0.39997558519241921"/>' +
        '</colorScale></cfRule>',
      numericRows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0]?.test
    expect(test?.kind).toBe('scale')
    if (!test || test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.color)).toEqual([
      resolveColor({ theme: '7', tint: '0.59999389629810485' }, DEFAULT_THEME),
      resolveColor({ theme: '4', tint: '0.39997558519241921' }, DEFAULT_THEME),
    ])
  })

  it('resolves a percent colour-scale stop between min and max', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row><row r="4"><c r="A4"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="min"/><cfvo type="percent" val="90"/>' +
        '<color rgb="FFFFFFFF"/><color rgb="FFFF0000"/></colorScale></cfRule>',
      rows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0].test
    expect(test.kind).toBe('scale')
    if (test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([1, 3.7])
  })

  it('resolves a simple formula colour-scale stop from the sheet values', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>2</v></c></row><row r="2"><c r="A2"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="num" val="0"/><cfvo type="formula" val="2*A1+3"/>' +
        '<color rgb="FFFFFFFF"/><color rgb="FF0000FF"/></colorScale></cfRule>',
      rows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0].test
    expect(test.kind).toBe('scale')
    if (test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([0, 7])
  })

  it('resolves a percentile colour-scale stop by percentile rank', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row><row r="4"><c r="A4"><v>100</v></c></row>'
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="percentile" val="50"/><cfvo type="max"/>' +
        '<color rgb="FFFFFFFF"/><color rgb="FFFF0000"/></colorScale></cfRule>',
      rows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0].test
    expect(test.kind).toBe('scale')
    if (test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([2.5, 100])
  })

  it('styles a cell compared with another cell', async () => {
    const worksheet =
      '<?xml version="1.0"?><worksheet>' +
      '<sheetData><row r="1"><c r="A1"><v>20</v></c></row>' +
      '<row r="2"><c r="A2"><v>20</v></c></row></sheetData>' +
      '<conditionalFormatting sqref="A2">' +
      '<cfRule type="cellIs" operator="equal" dxfId="0" priority="1"><formula>A1</formula></cfRule>' +
      '</conditionalFormatting></worksheet>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: { 'xl/worksheets/sheet1.xml': worksheet, 'xl/styles.xml': redFill },
      }),
    )
    const sheet = workbook.sheets[0]
    const cell = sheet.cells.get(cellKey(2, 1))

    expect(sheet.conditional[0].test).toMatchObject({ kind: 'compare', operator: 'equal', value: 20 })
    expect(conditionalStyle(cell, sheet.conditional, 2, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('resolves a cross-sheet cell reference in a rule', async () => {
    const first =
      '<?xml version="1.0"?><worksheet>' +
      '<sheetData><row r="1"><c r="A1"><v>2</v></c></row></sheetData>' +
      '<conditionalFormatting sqref="A1">' +
      '<cfRule type="cellIs" operator="equal" dxfId="0" priority="1"><formula>Sheet2!$A$2</formula></cfRule>' +
      '</conditionalFormatting></worksheet>'
    const second =
      '<?xml version="1.0"?><worksheet><sheetData>' +
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '<row r="2"><c r="A2"><v>2</v></c></row>' +
      '</sheetData></worksheet>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'Sheet1' }, { name: 'Sheet2' }], {
        parts: {
          'xl/worksheets/sheet1.xml': first,
          'xl/worksheets/sheet2.xml': second,
          'xl/styles.xml': redFill,
        },
      }),
    )
    const sheet = workbook.sheets[0]
    const cell = sheet.cells.get(cellKey(1, 1))

    expect(sheet.conditional[0].test).toMatchObject({ kind: 'compare', operator: 'equal', value: 2 })
    expect(conditionalStyle(cell, sheet.conditional, 1, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
  })

  it('follows a relative cell reference per cell across multiple rule ranges', async () => {
    const worksheet =
      '<?xml version="1.0"?><worksheet>' +
      '<sheetData>' +
      '<row r="1"><c r="D1"><v>0</v></c><c r="E1"><v>0</v></c><c r="F1"><v>0</v></c><c r="G1"><v>0</v></c></row>' +
      '<row r="2"><c r="A2"><v>10</v></c><c r="B2"><v>20</v></c><c r="D2"><v>0</v></c><c r="E2"><v>-1</v></c><c r="F2"><v>0</v></c><c r="G2"><v>0</v></c></row>' +
      '<row r="3"><c r="A3"><v>10</v></c><c r="B3"><v>20</v></c><c r="D3"><v>0</v></c><c r="E3"><v>0</v></c><c r="F3"><v>0</v></c><c r="G3"><v>0</v></c></row>' +
      '<row r="4"><c r="A4"><v>10</v></c><c r="B4"><v>20</v></c><c r="D4"><v>0</v></c><c r="E4"><v>-1</v></c><c r="F4"><v>0</v></c><c r="G4"><v>0</v></c></row>' +
      '<row r="5"><c r="D5"><v>0</v></c><c r="E5"><v>0</v></c><c r="F5"><v>0</v></c><c r="G5"><v>0</v></c></row>' +
      '</sheetData>' +
      '<conditionalFormatting sqref="A1:A2 A3:B4 D1:G5">' +
      '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="1"><formula>B2</formula></cfRule>' +
      '</conditionalFormatting></worksheet>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: { 'xl/worksheets/sheet1.xml': worksheet, 'xl/styles.xml': redFill },
      }),
    )
    const sheet = workbook.sheets[0]
    const fillAt = (row: number, column: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, column)), sheet.conditional, row, column)?.fill

    for (const [row, column] of [[1, 4], [3, 2], [3, 4], [4, 1], [4, 2]]) {
      expect(fillAt(row, column), `cell ${row}:${column}`).toBe('rgb(255, 0, 0)')
    }
    for (const [row, column] of [[2, 1], [2, 4], [3, 1], [4, 4], [5, 4]]) {
      expect(fillAt(row, column), `cell ${row}:${column}`).toBeUndefined()
    }
  })

  it('reads x14 conditional formatting with an inline dxf style', async () => {
    const worksheet =
      '<?xml version="1.0"?>' +
      '<worksheet xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"' +
      ' xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">' +
      '<sheetData><row r="1"><c r="A1"><v>20</v></c></row></sheetData>' +
      '<extLst><ext uri="{78C0D931-6437-407d-A8EE-F0AAD7539E65}">' +
      '<x14:conditionalFormattings><x14:conditionalFormatting>' +
      '<x14:cfRule type="cellIs" operator="equal" priority="1"><xm:f>20</xm:f>' +
      '<x14:dxf><fill><patternFill><bgColor rgb="FF92D050"/></patternFill></fill></x14:dxf>' +
      '</x14:cfRule><xm:sqref>A1</xm:sqref>' +
      '</x14:conditionalFormatting></x14:conditionalFormattings>' +
      '</ext></extLst></worksheet>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: { 'xl/worksheets/sheet1.xml': worksheet, 'xl/styles.xml': styleSheet('') },
      }),
    )
    const rule = workbook.sheets[0].conditional[0]

    expect(rule.ranges).toEqual([{ r1: 1, c1: 1, r2: 1, c2: 1 }])
    expect(rule.style.fill).toBe('rgb(146, 208, 80)')
    expect(rule.test).toMatchObject({ kind: 'compare', operator: 'equal', value: 20 })
  })

  it('leaves a rule it cannot read out of the model', async () => {
    const workbook = await read(
      '<cfRule type="dataBar" priority="1"><dataBar><cfvo type="min"/><cfvo type="max"/></dataBar></cfRule>',
      numericRows,
      styleSheet(''),
    )

    expect(workbook.sheets[0].conditional).toEqual([])
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('20')
  })
})
