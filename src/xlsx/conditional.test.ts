import { describe, expect, it, vi } from 'vitest'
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

const styleSheet = (dxf: string, count = 1) =>
  '<?xml version="1.0"?><styleSheet>' +
  '<fonts count="1"><font><sz val="11"/></font></fonts>' +
  '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
  '<borders count="1"><border/></borders>' +
  '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>' +
  `<dxfs count="${count}">${dxf}</dxfs>` +
  '</styleSheet>'

const redFill = styleSheet('<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>')

const dateSerial = (year: number, month: number, day: number) =>
  Math.round((Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000)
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

const customIconSheet = (iconAttrs: string, icons: string) =>
  '<?xml version="1.0"?>' +
  '<worksheet xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"' +
  ' xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">' +
  '<sheetData>' +
  '<row r="1"><c r="A1"><v>10</v></c></row>' +
  '<row r="2"><c r="A2"><v>50</v></c></row>' +
  '<row r="3"><c r="A3"><v>90</v></c></row>' +
  '</sheetData>' +
  '<extLst><ext uri="{78C0D931-6437-407d-A8EE-F0AAD7539E65}">' +
  '<x14:conditionalFormattings><x14:conditionalFormatting>' +
  '<x14:cfRule type="iconSet" priority="1">' +
  `<x14:iconSet iconSet="3Arrows" ${iconAttrs}>` +
  '<x14:cfvo type="percent"><xm:f>0</xm:f></x14:cfvo>' +
  '<x14:cfvo type="percent"><xm:f>33</xm:f></x14:cfvo>' +
  '<x14:cfvo type="percent"><xm:f>67</xm:f></x14:cfvo>' +
  icons +
  '</x14:iconSet></x14:cfRule>' +
  '<xm:sqref>A1:A3</xm:sqref>' +
  '</x14:conditionalFormatting></x14:conditionalFormattings>' +
  '</ext></extLst></worksheet>'

async function readCustomIcons(iconAttrs: string, icons: string) {
  return readXlsx(
    buildWorkbook([{ name: 'S' }], {
      parts: {
        'xl/worksheets/sheet1.xml': customIconSheet(iconAttrs, icons),
        'xl/styles.xml': styleSheet(''),
      },
    }),
  )
}

const customIcons =
  '<x14:cfIcon iconSet="3Signs" iconId="0"/>' +
  '<x14:cfIcon iconSet="3Flags" iconId="1"/>' +
  '<x14:cfIcon iconSet="3Symbols2" iconId="2"/>'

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

  it('styles cells that do not contain the rule text', async () => {
    const workbook = await read(
      '<cfRule type="notContainsText" operator="notContainsText" text="overdue" dxfId="0" priority="1"/>',
      textRows,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0].test).toEqual({
      kind: 'text',
      mode: 'notContains',
      text: 'overdue',
    })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
  })

  it('excludes text ignoring case', async () => {
    const workbook = await read(
      '<cfRule type="notContainsText" operator="notContainsText" text="OVERDUE" dxfId="0" priority="1"/>',
      textRows,
    )
    const sheet = workbook.sheets[0]

    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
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

  it('draws a pattern fill from a conditional rule', async () => {
    const dxf = styleSheet(
      '<dxf><fill><patternFill patternType="darkGrid">' +
        '<fgColor rgb="FFFF0000"/><bgColor rgb="FF0000FF"/>' +
        '</patternFill></fill></dxf>',
    )
    const workbook = await read(
      '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="1"><formula>10</formula></cfRule>',
      numericRows,
      dxf,
    )
    const sheet = workbook.sheets[0]
    const rule = sheet.conditional[0]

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
    expect(
      conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1),
    ).toBeNull()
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

  it('resolves a colour-scale stop using functions and a range', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '<row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row>'
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="num" val="0"/><cfvo type="formula" val="ROUND(AVERAGE(A1:A3),0)+1"/>' +
        '<color rgb="FFFFFFFF"/><color rgb="FF0000FF"/></colorScale></cfRule>',
      rows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0].test
    expect(test.kind).toBe('scale')
    if (test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([0, 3])
  })

  it('leaves out a colour-scale stop whose formula cannot be evaluated', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>2</v></c></row><row r="2"><c r="A2"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="colorScale" priority="1"><colorScale>' +
        '<cfvo type="num" val="0"/><cfvo type="formula" val="COUNTIF(A1:A2,1)"/>' +
        '<cfvo type="num" val="10"/><color rgb="FFFFFFFF"/><color rgb="FFFFFF00"/>' +
        '<color rgb="FFFF0000"/></colorScale></cfRule>',
      rows,
      styleSheet(''),
    )

    const test = workbook.sheets[0].conditional[0].test
    expect(test.kind).toBe('scale')
    if (test.kind !== 'scale') return
    expect(test.stops.map((stop) => stop.at)).toEqual([0, 10])
    expect(test.stops.map((stop) => stop.color)).toEqual([
      'rgb(255, 255, 255)',
      'rgb(255, 0, 0)',
    ])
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

  it('highlights the highest values under a top rule', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '<row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row>' +
      '<row r="4"><c r="A4"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="top10" rank="2" dxfId="0" priority="1"/>',
      rows,
    )
    const sheet = workbook.sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({ kind: 'rank', mode: 'top', count: 2, percent: false, cutoff: 3 })
    expect(conditionalStyle(sheet.cells.get(cellKey(3, 1)), sheet.conditional, 3, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(4, 1)), sheet.conditional, 4, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('highlights the bottom percentage of values under a bottom rule', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '<row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row>' +
      '<row r="4"><c r="A4"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="top10" rank="25" percent="1" bottom="1" dxfId="0" priority="1"/>',
      rows,
    )
    const sheet = workbook.sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({ kind: 'rank', mode: 'bottom', count: 25, percent: true, cutoff: 1 })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('highlights values below average under an average rule', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '<row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row>' +
      '<row r="4"><c r="A4"><v>10</v></c></row>'
    const workbook = await read(
      '<cfRule type="aboveAverage" aboveAverage="0" dxfId="0" priority="1"/>',
      rows,
    )
    const sheet = workbook.sheets[0]
    const rule = sheet.conditional[0]!

    expect(rule.test).toEqual({
      kind: 'average',
      mode: 'below',
      stdDev: 0,
      threshold: 4,
      inclusive: false,
    })
    for (const row of [1, 2, 3]) {
      expect(conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    }
    expect(conditionalStyle(sheet.cells.get(cellKey(4, 1)), sheet.conditional, 4, 1)).toBeNull()
  })

  it('supports equality and standard deviation in average rules', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>2</v></c></row>' +
      '<row r="2"><c r="A2"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="aboveAverage" aboveAverage="1" equalAverage="1" stdDev="1" dxfId="0" priority="1"/>',
      rows,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0].test).toMatchObject({
      kind: 'average',
      mode: 'equalAbove',
      stdDev: 1,
      threshold: 4,
      inclusive: true,
    })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
  })

  it('highlights duplicate and unique values', async () => {
    const rows =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>apple</t></is></c></row>' +
      '<row r="2"><c r="A2" t="inlineStr"><is><t>pear</t></is></c></row>' +
      '<row r="3"><c r="A3" t="inlineStr"><is><t>apple</t></is></c></row>'
    const styles = styleSheet(
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>' +
        '<dxf><font><color rgb="FF0000FF"/></font></dxf>',
      2,
    )
    const workbook = await read(
      '<cfRule type="duplicateValues" dxfId="0" priority="1"/>' +
        '<cfRule type="uniqueValues" dxfId="1" priority="2"/>',
      rows,
      styles,
    )
    const sheet = workbook.sheets[0]
    const duplicate = sheet.conditional[0].test
    const unique = sheet.conditional[1].test

    expect(duplicate.kind).toBe('duplicate')
    if (duplicate.kind !== 'duplicate') return
    expect(duplicate.unique).toBe(false)
    expect(duplicate.duplicates).toEqual(new Set(['text:apple']))
    expect(unique.kind).toBe('duplicate')
    if (unique.kind !== 'duplicate') return
    expect(unique.unique).toBe(true)
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({ color: 'rgb(0, 0, 255)' })
  })

  it('highlights blank and error cells', async () => {
    const rows =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>ok</t></is></c></row>' +
      '<row r="3"><c r="A3" t="e"><v>#DIV/0!</v></c></row>'
    const styles = styleSheet(
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>' +
        '<dxf><font><color rgb="FF0000FF"/></font></dxf>',
      2,
    )
    const workbook = await read(
      '<cfRule type="containsBlanks" dxfId="0" priority="1"/>' +
        '<cfRule type="containsErrors" dxfId="1" priority="2"/>',
      rows,
      styles,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0].test).toEqual({ kind: 'blank', errors: false, negate: false })
    expect(sheet.conditional[1].test).toEqual({ kind: 'blank', errors: true, negate: false })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(3, 1)), sheet.conditional, 3, 1)).toMatchObject({ color: 'rgb(0, 0, 255)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
  })

  it('highlights non-blank cells under a not-contains-blanks rule', async () => {
    const rows =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>ok</t></is></c></row>'
    const workbook = await read(
      '<cfRule type="notContainsBlanks" dxfId="0" priority="1"/>',
      rows,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional[0].test).toEqual({ kind: 'blank', errors: false, negate: true })
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({ fill: 'rgb(255, 0, 0)' })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toBeNull()
  })

  it('draws a proportional data bar in a cell', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>0</v></c></row>' +
      '<row r="2"><c r="A2"><v>50</v></c></row>' +
      '<row r="3"><c r="A3"><v>100</v></c></row>'
    const workbook = await read(
      '<cfRule type="dataBar" priority="1"><dataBar minLength="5" maxLength="95" showValue="0">' +
        '<cfvo type="min"/><cfvo type="max"/><color rgb="FF0070C0"/></dataBar></cfRule>',
      rows,
      styleSheet(''),
    )
    const sheet = workbook.sheets[0]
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

  it('ignores a data bar that cannot be resolved', async () => {
    const rows =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>text</t></is></c></row>'
    const workbook = await read(
      '<cfRule type="dataBar" priority="1"><dataBar>' +
        '<cfvo type="min"/><cfvo type="max"/><color rgb="FF0070C0"/></dataBar></cfRule>',
      rows,
      styleSheet(''),
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
  })

  it('draws an icon for the band a value falls in', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>10</v></c></row>' +
      '<row r="2"><c r="A2"><v>50</v></c></row>' +
      '<row r="3"><c r="A3"><v>90</v></c></row>'
    const workbook = await read(
      '<cfRule type="iconSet" priority="1"><iconSet iconSet="3TrafficLights1" showValue="1">' +
        '<cfvo type="percent" val="0"/><cfvo type="percent" val="33"/><cfvo type="percent" val="67"/>' +
        '</iconSet></cfRule>',
      rows,
      styleSheet(''),
    )
    const sheet = workbook.sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({
      kind: 'iconSet',
      iconSet: '3TrafficLights1',
      showValue: true,
      reverse: false,
    })
    if (test.kind !== 'iconSet') return
    expect(test.thresholds[0]).toBeCloseTo(36.4)
    expect(test.thresholds[1]).toBeCloseTo(63.6)

    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon
    expect(iconAt(1)).toMatchObject({ band: 0, glyph: '●', color: 'rgb(207, 0, 0)', showValue: true })
    expect(iconAt(2)).toMatchObject({ band: 1, glyph: '●', color: 'rgb(255, 192, 0)', showValue: true })
    expect(iconAt(3)).toMatchObject({ band: 2, glyph: '●', color: 'rgb(0, 176, 80)', showValue: true })
  })

  it('reverses icon order and hides the value when the icon set asks', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>10</v></c></row>' +
      '<row r="2"><c r="A2"><v>50</v></c></row>' +
      '<row r="3"><c r="A3"><v>90</v></c></row>'
    const workbook = await read(
      '<cfRule type="iconSet" priority="1"><iconSet iconSet="3Arrows" showValue="0" reverse="1">' +
        '<cfvo type="percent" val="0"/><cfvo type="percent" val="33"/><cfvo type="percent" val="67"/>' +
        '</iconSet></cfRule>',
      rows,
      styleSheet(''),
    )
    const sheet = workbook.sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({
      kind: 'iconSet',
      iconSet: '3Arrows',
      showValue: false,
      reverse: true,
    })
    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon
    expect(iconAt(1)).toMatchObject({ band: 2, glyph: '▲', color: 'rgb(0, 176, 80)', showValue: false })
    expect(iconAt(2)).toMatchObject({ band: 1, glyph: '▶', color: 'rgb(255, 192, 0)', showValue: false })
    expect(iconAt(3)).toMatchObject({ band: 0, glyph: '▼', color: 'rgb(207, 0, 0)', showValue: false })
  })

  it('draws custom icons for each band', async () => {
    const workbook = await readCustomIcons('custom="1"', customIcons)
    const sheet = workbook.sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({
      kind: 'iconSet',
      iconSet: '3Arrows',
      showValue: true,
      reverse: false,
    })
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

  it('reverses custom icon bands when the rule asks', async () => {
    const workbook = await readCustomIcons('custom="1" reverse="1"', customIcons)
    const sheet = workbook.sheets[0]
    const test = sheet.conditional[0].test

    expect(test).toMatchObject({ kind: 'iconSet', reverse: true })
    const iconAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.icon
    expect(iconAt(1)).toMatchObject({
      iconSet: '3Symbols2',
      band: 2,
      glyph: '\u2714',
      color: 'rgb(0, 176, 80)',
    })
    expect(iconAt(3)).toMatchObject({
      iconSet: '3Signs',
      band: 0,
      glyph: '\u2716',
      color: 'rgb(207, 0, 0)',
    })
  })

  it('ignores a custom icon set with missing or invalid icons', async () => {
    const cases = [
      '<x14:cfIcon iconSet="3Signs" iconId="0"/><x14:cfIcon iconSet="3Flags" iconId="1"/>',
      '<x14:cfIcon iconSet="Unknown" iconId="0"/>' +
        '<x14:cfIcon iconSet="3Flags" iconId="1"/>' +
        '<x14:cfIcon iconSet="3Symbols2" iconId="2"/>',
      '<x14:cfIcon iconSet="3Signs" iconId="9"/>' +
        '<x14:cfIcon iconSet="3Flags" iconId="1"/>' +
        '<x14:cfIcon iconSet="3Symbols2" iconId="2"/>',
      '<x14:cfIcon iconSet="NoIcons" iconId="1"/>' +
        '<x14:cfIcon iconSet="3Flags" iconId="1"/>' +
        '<x14:cfIcon iconSet="3Symbols2" iconId="2"/>',
    ]
    for (const icons of cases) {
      const workbook = await readCustomIcons('custom="1"', icons)
      expect(workbook.sheets[0].conditional).toEqual([])
    }
  })

  it('ignores an icon set that cannot be resolved', async () => {
    const rows =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>text</t></is></c></row>'
    const workbook = await read(
      '<cfRule type="iconSet" priority="1"><iconSet iconSet="3Arrows">' +
        '<cfvo type="percent" val="0"/><cfvo type="percent" val="33"/><cfvo type="percent" val="67"/>' +
        '</iconSet></cfRule>' +
        '<cfRule type="iconSet" priority="2"><iconSet iconSet="3Arrows" custom="1">' +
        '<cfvo type="percent" val="0"/><cfvo type="percent" val="33"/><cfvo type="percent" val="67"/>' +
        '</iconSet></cfRule>',
      rows,
      styleSheet(''),
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
  })

  it('styles cells whose formula evaluates true', async () => {
    const rows =
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '<row r="2"><c r="A2"><v>2</v></c></row>' +
      '<row r="3"><c r="A3"><v>3</v></c></row>' +
      '<row r="4"><c r="A4"><v>4</v></c></row>'
    const workbook = await read(
      '<cfRule type="expression" dxfId="0" priority="1"><formula>ISEVEN(ROW())</formula></cfRule>',
      rows,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toHaveLength(1)
    expect(sheet.conditional[0].test.kind).toBe('formula')
    const fillAt = (row: number) =>
      conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1, sheet.cells)?.fill
    expect(fillAt(1)).toBeUndefined()
    expect(fillAt(2)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3)).toBeUndefined()
    expect(fillAt(4)).toBe('rgb(255, 0, 0)')
  })

  it('shifts relative cell references and keeps absolute references', async () => {
    const worksheet =
      '<?xml version="1.0"?><worksheet><sheetData>' +
      '<row r="1"><c r="A1"><v>10</v></c><c r="B1" t="inlineStr"><is><t>no</t></is></c></row>' +
      '<row r="2"><c r="A2"><v>20</v></c><c r="B2" t="inlineStr"><is><t>yes</t></is></c></row>' +
      '<row r="3"><c r="A3"><v>5</v></c><c r="B3" t="inlineStr"><is><t>yes</t></is></c></row>' +
      '</sheetData><conditionalFormatting sqref="A1:A3">' +
      '<cfRule type="expression" dxfId="0" priority="1">' +
      '<formula>=AND($A1&gt;$A$1,B1="yes")</formula>' +
      '</cfRule></conditionalFormatting></worksheet>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: { 'xl/worksheets/sheet1.xml': worksheet, 'xl/styles.xml': redFill },
      }),
    )
    const sheet = workbook.sheets[0]
    const fillAt = (row: number, column: number) =>
      conditionalStyle(
        sheet.cells.get(cellKey(row, column)),
        sheet.conditional,
        row,
        column,
        sheet.cells,
      )?.fill

    expect(fillAt(1, 1)).toBeUndefined()
    expect(fillAt(2, 1)).toBe('rgb(255, 0, 0)')
    expect(fillAt(3, 1)).toBeUndefined()
  })

  it('ignores a formula rule it cannot evaluate', async () => {
    const workbook = await read(
      '<cfRule type="expression" dxfId="0" priority="1"><formula>COUNTIF(A1:A2,"&gt;0")</formula></cfRule>' +
        '<cfRule type="expression" dxfId="0" priority="2"><formula>A1&gt;</formula></cfRule>',
      numericRows,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1, sheet.cells)).toBeNull()
  })

  it('highlights dates in the current month', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 15, 12))
    try {
      const workbook = await read(
        '<cfRule type="timePeriod" timePeriod="thisMonth" dxfId="0" priority="1"/>',
        `<row r="1"><c r="A1"><v>${dateSerial(2026, 1, 5)}</v></c></row>` +
          `<row r="2"><c r="A2"><v>${dateSerial(2025, 12, 20)}</v></c></row>` +
          `<row r="3"><c r="A3"><v>${dateSerial(2026, 2, 1)}</v></c></row>`,
      )
      const sheet = workbook.sheets[0]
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
      expect(fillAt(3)).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('highlights dates in the last seven days', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 15, 12))
    try {
      const workbook = await read(
        '<cfRule type="timePeriod" timePeriod="last7Days" dxfId="0" priority="1"/>',
        `<row r="1"><c r="A1"><v>${dateSerial(2026, 1, 8)}</v></c></row>` +
          `<row r="2"><c r="A2"><v>${dateSerial(2026, 1, 9)}</v></c></row>` +
          `<row r="3"><c r="A3"><v>${dateSerial(2026, 1, 15)}</v></c></row>` +
          `<row r="4"><c r="A4"><v>${dateSerial(2026, 1, 16)}</v></c></row>`,
      )
      const sheet = workbook.sheets[0]
      const fillAt = (row: number) =>
        conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.fill
      expect(fillAt(1)).toBeUndefined()
      expect(fillAt(2)).toBe('rgb(255, 0, 0)')
      expect(fillAt(3)).toBe('rgb(255, 0, 0)')
      expect(fillAt(4)).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('highlights dates in the current week', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 15, 12))
    try {
      const workbook = await read(
        '<cfRule type="timePeriod" timePeriod="thisWeek" dxfId="0" priority="1"/>',
        `<row r="1"><c r="A1"><v>${dateSerial(2026, 1, 11)}</v></c></row>` +
          `<row r="2"><c r="A2"><v>${dateSerial(2026, 1, 17)}</v></c></row>` +
          `<row r="3"><c r="A3"><v>${dateSerial(2026, 1, 10)}</v></c></row>` +
          `<row r="4"><c r="A4"><v>${dateSerial(2026, 1, 18)}</v></c></row>`,
      )
      const sheet = workbook.sheets[0]
      const fillAt = (row: number) =>
        conditionalStyle(sheet.cells.get(cellKey(row, 1)), sheet.conditional, row, 1)?.fill
      expect(fillAt(1)).toBe('rgb(255, 0, 0)')
      expect(fillAt(2)).toBe('rgb(255, 0, 0)')
      expect(fillAt(3)).toBeUndefined()
      expect(fillAt(4)).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('ignores an unrecognised time period', async () => {
    const workbook = await read(
      '<cfRule type="timePeriod" timePeriod="fortnight" dxfId="0" priority="1"/>',
      numericRows,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional).toEqual([])
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toBeNull()
  })

  it('applies rules in priority order', async () => {
    const fills = styleSheet(
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>' +
        '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FF0000FF"/></patternFill></fill></dxf>',
      2,
    )
    const workbook = await read(
      '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="2"><formula>0</formula></cfRule>' +
        '<cfRule type="cellIs" operator="greaterThan" dxfId="1" priority="1"><formula>0</formula></cfRule>',
      numericRows,
      fills,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional.map((rule) => rule.priority)).toEqual([1, 2])
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({
      fill: 'rgb(0, 0, 255)',
    })
  })

  it('stops later rules when a matching rule says so', async () => {
    const fills = styleSheet(
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>' +
        '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FF0000FF"/></patternFill></fill></dxf>',
      2,
    )
    const workbook = await read(
      '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="2"><formula>4</formula></cfRule>' +
        '<cfRule type="cellIs" operator="greaterThan" dxfId="1" priority="1" stopIfTrue="1"><formula>10</formula></cfRule>',
      numericRows,
      fills,
    )
    const sheet = workbook.sheets[0]

    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({
      fill: 'rgb(0, 0, 255)',
    })
    expect(conditionalStyle(sheet.cells.get(cellKey(2, 1)), sheet.conditional, 2, 1)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
  })

  it('ties equal priorities by file order', async () => {
    const fills = styleSheet(
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>' +
        '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FF0000FF"/></patternFill></fill></dxf>',
      2,
    )
    const workbook = await read(
      '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="1"><formula>0</formula></cfRule>' +
        '<cfRule type="cellIs" operator="greaterThan" dxfId="1" priority="1"><formula>0</formula></cfRule>',
      numericRows,
      fills,
    )
    const sheet = workbook.sheets[0]

    expect(sheet.conditional.map((rule) => rule.priority)).toEqual([1, 1])
    expect(conditionalStyle(sheet.cells.get(cellKey(1, 1)), sheet.conditional, 1, 1)).toMatchObject({
      fill: 'rgb(255, 0, 0)',
    })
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
