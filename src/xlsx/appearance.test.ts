import { describe, expect, it } from 'vitest'
import { cellKey } from '../model/types'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const sheet = (inner: string, cols?: string) =>
  `<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${inner}${cols ?? ''}</styleSheet>`

const fontsAndFills = `
<fonts count="2">
  <font><sz val="11"/><color rgb="FF000000"/></font>
  <font><b/><sz val="11"/><color rgb="FFFF0000"/></font>
</fonts>
<fills count="2">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/></border></borders>`

const withFormat = (numFmtId: number, extra = '') => sheet(`
<numFmts count="1"><numFmt numFmtId="164" formatCode="0.00&quot; kg&quot;"/></numFmts>
${fontsAndFills}${extra}
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="${numFmtId}" fontId="1" fillId="1" borderId="0"/>
</cellXfs>`)

function cell(rows: string) {
  return [{ name: 'S', rows }]
}

describe('the appearance a file gives a cell', () => {
  it('draws a bold filled cell the way the file describes it', async () => {
    const stylesXml = sheet(`
${fontsAndFills}
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="1" fillId="1" borderId="0"/>
</cellXfs>`)

    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    const drawn = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 1))!.style]

    expect(drawn.bold).toBe(true)
    expect(drawn.fill).toBe('rgb(255, 255, 0)')
    expect(drawn.color).toBe('rgb(255, 0, 0)')
  })

  it('draws only the borders the file sets', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="2">
  <border><left/><right/><top/><bottom/></border>
  <border><left/><right/><top/><bottom style="thin"><color rgb="FF000000"/></bottom></border>
</borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="1"/>
</cellXfs>`)

    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    const drawn = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 1))!.style]

    expect(drawn.border.bottom).toEqual({ color: 'rgb(0, 0, 0)', width: 1 })
    expect(drawn.border.top).toBeUndefined()
    expect(drawn.border.left).toBeUndefined()
    expect(drawn.border.right).toBeUndefined()
  })

  it('draws a pattern fill from its foreground colour or the grey fallback', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="3">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="lightUp"/></fill>
  <fill><patternFill patternType="darkGrid"><fgColor rgb="FFFF0000"/></patternFill></fill>
</fills>
<borders count="1"><border/></borders>
<cellXfs count="3">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="1" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="2" borderId="0"/>
</cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1</v></c><c r="B1" s="2"><v>2</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    const a = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 1))!.style]
    const b = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 2))!.style]
    expect(a.fill).toBeNull()
    expect(a.fillPattern).toEqual({
      kind: 'lightUp',
      foreground: 'rgb(192, 192, 192)',
      background: null,
    })
    expect(b.fill).toBeNull()
    expect(b.fillPattern).toEqual({
      kind: 'darkGrid',
      foreground: 'rgb(255, 0, 0)',
      background: null,
    })
  })

  it('draws a patterned cell with its foreground and background', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="2">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="lightUp"><fgColor rgb="FFFF0000"/><bgColor rgb="FF0000FF"/></patternFill></fill>
</fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="1" borderId="0"/>
</cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>7</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )
    const sheetRead = workbook.sheets[0]
    const drawn = workbook.styles[sheetRead.cells.get(cellKey(1, 1))!.style]

    expect(drawn.fill).toBe('rgb(0, 0, 255)')
    expect(drawn.fillPattern).toEqual({
      kind: 'lightUp',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 0, 255)',
    })
    expect(sheetRead.cells.get(cellKey(1, 1))?.display).toBe('7')
  })

  it('draws every named pattern kind', async () => {
    const kinds = [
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
    ]
    const fills = kinds
      .map(
        (kind) =>
          `<fill><patternFill patternType="${kind}"><fgColor rgb="FFFF0000"/><bgColor rgb="FF0000FF"/></patternFill></fill>`,
      )
      .join('')
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="${kinds.length}">${fills}</fills>
<borders count="1"><border/></borders>
<cellXfs count="${kinds.length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>${kinds
      .map(
        (_, index) =>
          `<xf numFmtId="0" fontId="0" fillId="${index}" borderId="0"/>`,
      )
      .join('')}</cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1"><v>1</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    expect(workbook.styles.slice(1).map((drawn) => drawn.fillPattern?.kind)).toEqual(kinds)
  })

  it('keeps a cell readable with a missing or unknown pattern colour', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="3">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="lightUp"><fgColor rgb="FFFF0000"/></patternFill></fill>
  <fill><patternFill patternType="mysteryPattern"><fgColor rgb="FF00FF00"/></patternFill></fill>
</fills>
<borders count="1"><border/></borders>
<cellXfs count="3">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="1" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="2" borderId="0"/>
</cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>7</v></c><c r="B1" s="2"><v>8</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )
    const sheetRead = workbook.sheets[0]
    const missing = workbook.styles[sheetRead.cells.get(cellKey(1, 1))!.style]
    const unknown = workbook.styles[sheetRead.cells.get(cellKey(1, 2))!.style]

    expect(missing.fillPattern).toEqual({
      kind: 'lightUp',
      foreground: 'rgb(255, 0, 0)',
      background: null,
    })
    expect(unknown.fillPattern).toBeUndefined()
    expect(unknown.fill).toBe('rgb(0, 255, 0)')
    expect(sheetRead.cells.get(cellKey(1, 1))?.display).toBe('7')
    expect(sheetRead.cells.get(cellKey(1, 2))?.display).toBe('8')
  })

  it('keeps a cell readable when a colour cannot be resolved', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/><color theme="99"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>`)

    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1"><v>7</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    expect(workbook.styles[0].color).toBe('rgb(0, 0, 0)')
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('7')
  })

  it('resolves indexed colours from the workbook custom palette', async () => {
    const entries = new Array<string>(64).fill('00000000')
    entries[18] = '00094A74'
    entries[61] = '00E8E8E8'
    const stylesXml = sheet(`
<fonts count="2"><font><sz val="11"/></font><font><sz val="11"/><color indexed="18"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor indexed="61"/></patternFill></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="1" borderId="0"/></cellXfs>
<colors><indexedColors>${entries.map((rgb) => `<rgbColor rgb="${rgb}"/>`).join('')}</indexedColors></colors>`)

    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    const drawn = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 1))!.style]
    expect(drawn.fill).toBe('rgb(232, 232, 232)')
    expect(drawn.color).toBe('rgb(9, 74, 116)')
  })

  it('shares one resolved style between cells that carry the same one', async () => {
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1</v></c><c r="B1" s="1"><v>2</v></c></row>'), {
        parts: { 'xl/styles.xml': withFormat(0) },
      }),
    )

    const a = workbook.sheets[0].cells.get(cellKey(1, 1))!.style
    const b = workbook.sheets[0].cells.get(cellKey(1, 2))!.style

    expect(a).toBe(b)
  })
})

describe('the number a file shows', () => {
  it('shows a date as a date rather than its serial number', async () => {
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>45672</v></c></row>'), {
        parts: { 'xl/styles.xml': withFormat(14) },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1/15/2025')
  })

  it('uses the 1904 system when the file says so', async () => {
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>0</v></c></row>'), {
        date1904: true,
        parts: { 'xl/styles.xml': withFormat(14) },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1/1/1904')
  })

  it('applies a custom format the file carries', async () => {
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1.5</v></c></row>'), {
        parts: { 'xl/styles.xml': withFormat(164) },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1.50 kg')
  })

  it('keeps the two sides of an accounting fill format on the cell', async () => {
    const stylesXml = sheet(`
<numFmts count="1"><numFmt numFmtId="164" formatCode="_(&quot;$&quot;* #,##0.00_)"/></numFmts>
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="164" fontId="0" fillId="0" borderId="0"/>
</cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>2000</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )
    const drawn = workbook.sheets[0].cells.get(cellKey(1, 1))

    expect(drawn?.display).toBe(' $2,000.00 ')
    expect(drawn?.accounting).toEqual({ left: ' $', right: '2,000.00 ' })
  })
})

describe('the size of a column and a row', () => {
  it('draws a column at the width the file gives it', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', cols: '<col min="1" max="1" width="20" customWidth="1"/>' }]),
    )

    expect(workbook.sheets[0].columnWidths[1]).toBe(145)
  })

  it('falls back to the default width for a column the file does not size', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', cols: '<col min="1" max="1" width="20" customWidth="1"/>' }]),
    )

    expect(workbook.sheets[0].columnWidths[1]).toBe(145)
    expect(workbook.sheets[0].columnWidths[2]).toBe(64)
  })

  it('wraps text inside its cell and grows the row', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1"/></xf>
</cellXfs>`)

    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            cols: '<col min="1" max="1" width="10"/>',
            rows: `<row r="1"><c r="A1" s="1" t="inlineStr"><is><t>${'a'.repeat(30)}</t></is></c></row>`,
          },
        ],
        { parts: { 'xl/styles.xml': stylesXml } },
      ),
      { measureText: (text) => text.length * 7 },
    )

    expect(workbook.sheets[0].rowHeights[1]).toBeGreaterThan(24)
  })

  it('measures wrapped lines in the cell font and sizes the row for the drawn line height', async () => {
    const stylesXml = sheet(`
<fonts count="2">
  <font><sz val="10"/><name val="Arial"/></font>
  <font><sz val="12"/><name val="Verdana"/></font>
</fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="1" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1"/></xf>
</cellXfs>`)
    const families: (string | null | undefined)[] = []

    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            cols: '<col min="1" max="1" width="20"/>',
            rows: `<row r="1"><c r="A1" s="1" t="inlineStr"><is><t>${'a'.repeat(40)}</t></is></c></row>`,
          },
        ],
        { parts: { 'xl/styles.xml': stylesXml } },
      ),
      {
        measureText: (text, _sizePx, _bold, family) => {
          families.push(family)
          return text.length * 7.5
        },
      },
    )

    expect(families.length).toBeGreaterThan(0)
    expect(families.every((family) => family === 'Verdana')).toBe(true)
    // Column width 20 in Arial 10 is 145px; cell padding and right border leave
    // 136px, so 40 characters measuring 300px take three lines. The 12pt line
    // box is 16px, giving 52px for the row.
    expect(workbook.sheets[0].rowHeights[1]).toBe(52)
  })

  it('cuts text that does not wrap at the cell edge', async () => {
    const workbook = await readXlsx(
      buildWorkbook([
        {
          name: 'S',
          cols: '<col min="1" max="1" width="10"/>',
          rows: `<row r="1"><c r="A1" t="inlineStr"><is><t>${'a'.repeat(30)}</t></is></c></row>`,
        },
      ]),
      { measureText: (text) => text.length * 7 },
    )

    expect(workbook.sheets[0].rowHeights[1]).toBe(24)
  })

  it('keeps the height the file gives a row whose text would wrap', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1"/></xf>
</cellXfs>`)

    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            cols: '<col min="1" max="1" width="10"/>',
            rows: `<row r="1" ht="20" customHeight="1"><c r="A1" s="1" t="inlineStr"><is><t>${'word '.repeat(30)}</t></is></c></row>`,
          },
        ],
        { parts: { 'xl/styles.xml': stylesXml } },
      ),
      { measureText: (text) => text.length * 7 },
    )

    expect(workbook.sheets[0].rowHeights[1]).toBe(27)
  })

  it('measures a wrapped merged cell across its merged width', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1"/></xf>
</cellXfs>`)
    const sheetXml =
      '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<cols><col min="1" max="3" width="20"/></cols>' +
      '<sheetData><row r="1"><c r="A1" s="1" t="inlineStr"><is><t>' +
      'a'.repeat(40) +
      '</t></is></c></row></sheetData>' +
      '<mergeCells><mergeCell ref="A1:C1"/></mergeCells></worksheet>'

    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: {
          'xl/styles.xml': stylesXml,
          'xl/worksheets/sheet1.xml': sheetXml,
        },
      }),
      { measureText: (text) => text.length * 7 },
    )

    expect(workbook.sheets[0].rowHeights[1]).toBe(24)
  })

  it('sizes an unwrapped cell by its stored lines rather than the column width', async () => {
    const workbook = await readXlsx(
      buildWorkbook([
        {
          name: 'S',
          cols: '<col min="1" max="1" width="10"/>',
          rows: `<row r="1"><c r="A1" t="inlineStr"><is><t>\n${'a'.repeat(60)}</t></is></c></row>`,
        },
      ]),
      { measureText: (text) => text.length * 7 },
    )

    expect(workbook.sheets[0].rowHeights[1]).toBe(34)
  })

  it('counts the rows below a merged top row toward its wrapped height', async () => {
    const stylesXml = sheet(`
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1"/></xf>
</cellXfs>`)
    const sheetXml =
      '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<cols><col min="1" max="1" width="20"/></cols>' +
      '<sheetData><row r="1"><c r="A1" s="1" t="inlineStr"><is><t>' +
      'a'.repeat(40) +
      '</t></is></c></row>' +
      '<row r="2" ht="30" customHeight="1"><c r="A2"/></row></sheetData>' +
      '<mergeCells><mergeCell ref="A1:A2"/></mergeCells></worksheet>'

    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: {
          'xl/styles.xml': stylesXml,
          'xl/worksheets/sheet1.xml': sheetXml,
        },
      }),
      { measureText: (text) => text.length * 7 },
    )

    expect(workbook.sheets[0].rowHeights[1]).toBe(24)
  })
})

describe('a workbook whose appearance is missing', () => {
  it('opens a workbook with no style part at all', async () => {
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1"><v>1</v></c></row>')),
    )

    expect(workbook.styles).toHaveLength(1)
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1')
  })

  it('opens a workbook whose style part cannot be read', async () => {
    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="3"><v>1</v></c></row>'), {
        parts: { 'xl/styles.xml': 'this is not a style sheet' },
      }),
    )

    expect(workbook.styles).toHaveLength(1)
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1')
  })
})
  it('draws a cell in the font the file names', async () => {
    const stylesXml = sheet(`
<fonts count="2">
  <font><sz val="11"/></font>
  <font><sz val="11"/><name val="Calibri Light"/></font>
</fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border/></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="0" fontId="1" fillId="0" borderId="0"/>
</cellXfs>`)

    const workbook = await readXlsx(
      buildWorkbook(cell('<row r="1"><c r="A1" s="1"><v>1</v></c></row>'), {
        parts: { 'xl/styles.xml': stylesXml },
      }),
    )

    const style = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 1))!.style]
    expect(style.family).toBe('Calibri Light')
    expect(workbook.styles[0].family).toBeNull()
  })