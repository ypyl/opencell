import { describe, expect, it } from 'vitest'
import { formatCell } from '../number/format'
import { buildWorkbook } from '../test/workbook-builder'
import { cellKey } from '../model/types'
import { readXlsx } from './read'
import { resolveColor, tintColor, DEFAULT_THEME } from './theme'
import { resolveTable } from './tables'

const styles = (inner: string) =>
  `<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${inner}</styleSheet>`

const baseFonts =
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/><color rgb="FF000000"/></font>' +
  '<font><sz val="11"/><name val="Courier New"/><color rgb="FF000000"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF0000FF"/></patternFill></fill></fills>'

async function workbookWith(sheet: Parameters<typeof buildWorkbook>[0][number], styleXml?: string) {
  return readXlsx(
    buildWorkbook([sheet], {
      ...(styleXml ? { parts: { 'xl/styles.xml': styleXml } } : {}),
    }),
  )
}

describe('Excel display gap readers', () => {
  it('reads underline styles and resolves the minor theme font', async () => {
    const theme =
      '<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<a:themeElements><a:clrScheme name="Office">' +
      '<a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>' +
      '<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>' +
      '<a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2>' +
      '<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>' +
      '<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>' +
      '<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink>' +
      '</a:clrScheme><a:fontScheme name="Office">' +
      '<a:majorFont><a:latin typeface="Cambria"/></a:majorFont>' +
      '<a:minorFont><a:latin typeface="Aptos"/></a:minorFont>' +
      '</a:fontScheme></a:themeElements></a:theme>'
    const styleXml = styles(`
      <fonts count="4">
        <font><sz val="11"/><scheme val="minor"/><color rgb="FF000000"/></font>
        <font><sz val="11"/><u val="double"/></font>
        <font><sz val="11"/><u val="singleAccounting"/></font>
        <font><sz val="11"/><u val="single"/></font>
      </fonts>
      ${baseFonts.slice(baseFonts.indexOf('<fills'))}
      <borders count="1"><border><left/><right/><top/><bottom/></border></borders>
      <cellXfs count="4">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
        <xf numFmtId="0" fontId="1" fillId="0" borderId="0"/>
        <xf numFmtId="0" fontId="2" fillId="0" borderId="0"/>
        <xf numFmtId="0" fontId="3" fillId="0" borderId="0"/>
      </cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            rows:
              '<row r="1"><c r="A1" s="0"><v>1</v></c><c r="B1" s="1"><v>2</v></c>' +
              '<c r="C1" s="2"><v>3</v></c><c r="D1" s="3"><v>4</v></c></row>',
          },
        ],
        { parts: { 'xl/styles.xml': styleXml, 'xl/theme/theme1.xml': theme } },
      ),
    )
    const cellStyle = (ref: string) => {
      const column = ref.charCodeAt(0) - 64
      return workbook.styles[workbook.sheets[0].cells.get(cellKey(1, column))!.style]
    }
    expect(cellStyle('A').family).toBe('Aptos')
    expect(cellStyle('B').underline).toBe(true)
    expect(cellStyle('B').underlineStyle).toBe('double')
    expect(cellStyle('C').underlineStyle).toBe('singleAccounting')
    expect(cellStyle('D').underlineStyle).toBe('single')
  })

  it('reads diagonal borders and gradient fills', async () => {
    const styleXml = styles(`
      ${baseFonts.slice(0, baseFonts.indexOf('<fills'))}
      <fills count="3">
        <fill><patternFill patternType="none"/></fill>
        <fill><gradientFill degree="90" type="linear">
          <stop position="0"><color rgb="FFFF0000"/></stop>
          <stop position="0.5"><color rgb="FF00FF00"/></stop>
          <stop position="1"><color rgb="FF0000FF"/></stop>
        </gradientFill></fill>
        <fill><gradientFill type="path"><stop position="0"><color rgb="FFFFFF00"/></stop><stop position="1"><color rgb="FF000000"/></stop></gradientFill></fill>
      </fills>
      <borders count="3">
        <border><left/><right/><top/><bottom/></border>
        <border diagonalUp="1"><left/><right/><top/><bottom/><diagonal style="thin"><color rgb="FFFF0000"/></diagonal></border>
        <border diagonalUp="1" diagonalDown="1"><left/><right/><top/><bottom/><diagonal style="double"><color rgb="FF0000FF"/></diagonal></border>
      </borders>
      <cellXfs count="6">
        <xf numFmtId="0" fontId="0" fillId="1" borderId="0"/>
        <xf numFmtId="0" fontId="0" fillId="2" borderId="0"/>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="1"/>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="2"/>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
      </cellXfs>`)
    const workbook = await workbookWith(
      {
        name: 'S',
        rows:
          '<row r="1"><c r="A1" s="0"><v>1</v></c><c r="B1" s="1"><v>2</v></c>' +
          '<c r="C1" s="2"><v>3</v></c><c r="D1" s="3"><v>4</v></c><c r="E1" s="4"><v>5</v></c></row>',
      },
      styleXml,
    )
    const styleOf = (ref: string) => {
      const column = ref.charCodeAt(0) - 64
      return workbook.styles[workbook.sheets[0].cells.get(cellKey(1, column))!.style]
    }
    expect(styleOf('A').fillGradient?.kind).toBe('linear')
    expect(styleOf('A').fillGradient?.stops.map((stop) => stop.color)).toEqual([
      'rgb(255, 0, 0)',
      'rgb(0, 255, 0)',
      'rgb(0, 0, 255)',
    ])
    expect(styleOf('B').fillGradient?.kind).toBe('path')
    expect(styleOf('C').border.diagonalUp).toEqual({
      color: 'rgb(255, 0, 0)',
      width: 1,
    })
    expect(styleOf('D').border.diagonalUp).toBeDefined()
    expect(styleOf('D').border.diagonalDown).toBeDefined()
    expect(styleOf('E').border.diagonalUp).toBeUndefined()
  })

  it('reads a gradient with no readable stops as no fill', async () => {
    const styleXml = styles(`
      ${baseFonts.slice(0, baseFonts.indexOf('<fills'))}
      <fills count="2"><fill><patternFill patternType="none"/></fill><fill><gradientFill degree="0"/></fill></fills>
      <borders count="1"><border><left/><right/><top/><bottom/></border></borders>
      <cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="1" borderId="0"/></cellXfs>`)
    const workbook = await workbookWith(
      { name: 'S', rows: '<row r="1"><c r="A1" s="0"><v>1</v></c></row>' },
      styleXml,
    )
    const drawn = workbook.styles[workbook.sheets[0].cells.get(cellKey(1, 1))!.style]
    expect(drawn.fill).toBeNull()
    expect(drawn.fillGradient).toBeUndefined()
  })

  it('reads sheet view flags', async () => {
    const workbook = await workbookWith({
      name: 'S',
      view: '<sheetView showZeros="0" showRowColHeaders="0" rightToLeft="1"/>',
      rows: '<row r="1"><c r="A1"><v>1</v></c></row>',
    })
    const sheet = workbook.sheets[0]
    expect(sheet.hiddenZeros).toBe(true)
    expect(sheet.showHeaders).toBe(false)
    expect(sheet.rightToLeft).toBe(true)
  })

  it('reads the saved active cell and scroll cell', async () => {
    const workbook = await workbookWith({
      name: 'S',
      view:
        '<sheetView topLeftCell="B2"><selection activeCell="D4" sqref="D4"/><pane topLeftCell="B2"/></sheetView>',
      rows: '<row r="1"><c r="A1"><v>1</v></c></row>',
    })
    expect(workbook.sheets[0].activeCell).toEqual({ row: 4, column: 4 })
    expect(workbook.sheets[0].scrollCell).toEqual({ row: 2, column: 2 })
  })

  it('reads row and column styles and takes a fill from the named base style', async () => {
    const styleXml = styles(`
      ${baseFonts}
      <borders count="2"><border><left/><right/><top/><bottom/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF000000"/></bottom></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="1" borderId="0"/></cellStyleXfs>
      <cellXfs count="3">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
        <xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="1" applyFill="0"/>
        <xf numFmtId="0" fontId="1" fillId="2" borderId="0"/>
      </cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            cols: '<col min="2" max="2" style="1" width="9"/>',
            rows:
              '<row r="1" s="2" customFormat="1"><c r="A1"><v>1</v></c></row>' +
              '<row r="2"><c r="B2" s="1"><v>2</v></c></row>',
          },
        ],
        { parts: { 'xl/styles.xml': styleXml } },
      ),
    )
    const sheet = workbook.sheets[0]
    expect(workbook.styles[sheet.columnStyles!.get(2)!].border.bottom).toBeDefined()
    expect(workbook.styles[sheet.rowStyles!.get(1)!].fill).toBe('rgb(0, 0, 255)')
    const baseDrawn = workbook.styles[sheet.cells.get(cellKey(2, 2))!.style]
    expect(baseDrawn.fill).toBe('rgb(255, 0, 0)')
    expect(baseDrawn.border.bottom).toBeDefined()
  })

  it('reads conditional dxf styles and number format', async () => {
    const styleXml = styles(`
      ${baseFonts}
      <borders count="1"><border><left/><right/><top/><bottom/></border></borders>
      <cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>
      <dxfs count="1"><dxf>
        <font><u val="double"/><strike/><sz val="20"/><name val="Courier New"/></font>
        <numFmt formatCode="0.00"/>
        <fill><gradientFill degree="0"><stop position="0"><color rgb="FF00FF00"/></stop><stop position="1"><color rgb="FF0000FF"/></stop></gradientFill></fill>
        <border diagonalUp="1"><diagonal style="thin"><color rgb="FF000000"/></diagonal><left/><right/><top/><bottom/></border>
        <alignment horizontal="distributed" indent="2"/>
      </dxf></dxfs>`)
    const sheet = {
      name: 'S',
      rows: '<row r="1"><c r="A1"><v>2</v></c></row>',
      tail:
        '<conditionalFormatting sqref="A1"><cfRule type="cellIs" operator="greaterThan" priority="1" dxfId="0"><formula>0</formula></cfRule></conditionalFormatting>',
    }
    const workbook = await readXlsx(
      buildWorkbook([sheet], { parts: { 'xl/styles.xml': styleXml } }),
    )
    const rule = workbook.sheets[0].conditional[0]
    expect(rule.style.underline).toBe(true)
    expect(rule.style.underlineStyle).toBe('double')
    expect(rule.style.strike).toBe(true)
    expect(rule.style.size).toBe(20)
    expect(rule.style.family).toBe('Courier New')
    expect(rule.style.numFmt).toBe('0.00')
    expect(rule.style.fillGradient?.stops).toHaveLength(2)
    expect(rule.style.border?.diagonalUp).toBeDefined()
    expect(rule.style.align).toBe('distributed')
    expect(rule.style.indent).toBe(2)
  })

  it('reads threaded comments and prefers a threaded comment over a legacy note on the same cell', async () => {
    const rels =
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.microsoft.com/office/2017/10/relationships/threadedComment" Target="../threadedComments/threadedComment1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="../comments1.xml"/>' +
      '</Relationships>'
    const threaded =
      '<?xml version="1.0"?><ThreadedComments xmlns="http://schemas.microsoft.com/office/spreadsheetml/2018/threadedcomments">' +
      '<threadedComment ref="A1" personId="{p1}" id="{c1}"><text>Check this</text></threadedComment>' +
      '<threadedComment ref="A1" personId="{p2}" parentId="{c1}"><text>Reply one</text></threadedComment>' +
      '<threadedComment ref="A1" personId="{p2}" parentId="{c1}"><text>Reply two</text></threadedComment>' +
      '</ThreadedComments>'
    const people =
      '<?xml version="1.0"?><ThreadedAuthors xmlns="http://schemas.microsoft.com/office/spreadsheetml/2018/threadedcomments">' +
      '<person displayName="Ana" id="{p1}"/><person displayName="Bob" id="{p2}"/></ThreadedAuthors>'
    const legacy =
      '<?xml version="1.0"?><comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<authors><author>Old</author></authors><commentList><comment ref="A1" authorId="0"><text><t>Legacy note</t></text></comment></commentList></comments>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>x</t></is></c></row>' }], {
        parts: {
          'xl/worksheets/_rels/sheet1.xml.rels': rels,
          'xl/threadedComments/threadedComment1.xml': threaded,
          'xl/threadedComments/threadedPeople.xml': people,
          'xl/comments1.xml': legacy,
        },
      }),
    )
    expect(workbook.sheets[0].comments?.get(cellKey(1, 1))).toEqual({
      text: 'Check this',
      author: 'Ana',
      replies: 2,
    })
  })

  it('opens a sheet whose threaded-comment part cannot be read', async () => {
    const rels =
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.microsoft.com/office/2017/10/relationships/threadedComment" Target="../threadedComments/threadedComment1.xml"/>' +
      '</Relationships>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>7</v></c></row>' }], {
        parts: {
          'xl/worksheets/_rels/sheet1.xml.rels': rels,
          'xl/threadedComments/threadedComment1.xml': '<ThreadedComments><broken>',
        },
      }),
    )
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.value).toBe(7)
  })

  it('reads validation prompts and lists', async () => {
    const workbook = await workbookWith({
      name: 'S',
      rows:
        '<row r="1"><c r="A1" t="inlineStr"><is><t>One</t></is></c></row>' +
        '<row r="2"><c r="A2" t="inlineStr"><is><t>Two</t></is></c><c r="B2"><v>1</v></c></row>',
      tail:
        '<dataValidations count="2">' +
        '<dataValidation type="list" sqref="A1" promptTitle="Pick" prompt="Choose one" showInputMessage="1"><formula1>"One,Two"</formula1></dataValidation>' +
        '<dataValidation type="list" sqref="B2" showDropDown="1"><formula1>A1:A2</formula1></dataValidation>' +
        '</dataValidations>',
    })
    const validations = workbook.sheets[0].validations!
    expect(validations.get(cellKey(1, 1))?.promptTitle).toBe('Pick')
    expect(validations.get(cellKey(1, 1))?.list).toEqual(['One', 'Two'])
    expect(validations.get(cellKey(2, 2))?.list).toEqual(['One', 'Two'])
    expect(validations.get(cellKey(2, 2))?.showDropdown).toBe(false)
  })

  it('reads table style options and built-in totals styling', () => {
    const tableXml =
      '<?xml version="1.0"?><table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="T" displayName="T" ref="A1:D5" totalsRowCount="1">' +
      '<tableColumns count="4"><tableColumn id="1" name="A"/><tableColumn id="2" name="B"/><tableColumn id="3" name="C"/><tableColumn id="4" name="D"/></tableColumns>' +
      '<tableStyleInfo name="TableStyleMedium3" showRowStripes="1" showColumnStripes="1" showFirstColumn="1" showLastColumn="1"/>' +
      '</table>'
    void tableXml
    const table = resolveTable(
      {
        range: { fromRow: 1, fromColumn: 1, toRow: 5, toColumn: 4 },
        styleName: 'TableStyleMedium3',
        stripes: true,
        columnStripes: true,
        firstColumn: true,
        lastColumn: true,
        headerRowCount: 1,
        headerRowDxfId: -1,
        headerRowBorderDxfId: -1,
        dataDxfId: -1,
        totalRowCount: 1,
        autoFilter: null,
      },
      new Map(),
      new Map(),
      DEFAULT_THEME,
    )
    expect(table.columnStripes).toBe(true)
    expect(table.firstColumn).toBe(true)
    expect(table.lastColumn).toBe(true)
    expect(table.headerRowCount).toBe(1)
    expect(table.totalRowCount).toBe(1)
    expect(table.totalBold).toBe(true)
    expect(table.totalFill).toBeTruthy()
  })

  it('draws a chart series in its named colour', async () => {
    const drawing =
      '<?xml version="1.0"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<xdr:twoCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>8</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
      '<xdr:graphicFrame><a:graphic><a:graphicData><c:chart r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame></xdr:twoCellAnchor></xdr:wsDr>'
    const chart =
      '<?xml version="1.0"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<c:chart><c:plotArea><c:lineChart><c:ser><c:spPr><a:ln><a:solidFill><a:srgbClr val="C0504D"/></a:solidFill></a:ln></c:spPr>' +
      '<c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>12</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser></c:lineChart></c:plotArea></c:chart></c:chartSpace>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
        parts: {
          'xl/worksheets/_rels/sheet1.xml.rels':
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>',
          'xl/drawings/drawing1.xml': drawing,
          'xl/drawings/_rels/drawing1.xml.rels':
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/></Relationships>',
          'xl/charts/chart1.xml': chart,
        },
      }),
    )
    expect(workbook.sheets[0].charts[0].colors?.[0]).toBe('rgb(192, 80, 77)')
  })

  it('shows a date in a 1904 workbook as that date', async () => {
    const styleXml = styles(`
      ${baseFonts}
      <numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>
      <fonts count="1"><font><sz val="11"/></font></fonts>
      <fills count="1"><fill><patternFill patternType="none"/></fill></fills>
      <borders count="1"><border><left/><right/><top/><bottom/></border></borders>
      <cellXfs count="1"><xf numFmtId="164" fontId="0" fillId="0" borderId="0"/></cellXfs>`)
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
        date1904: true,
        parts: { 'xl/styles.xml': styleXml },
      }),
    )
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1904-01-02')
  })

  it('lightens a theme colour by its tint', () => {
    const tinted = resolveColor({ theme: '5', tint: '0.5' }, DEFAULT_THEME)
    expect(tinted).toBe(tintColor(resolveColor({ theme: '5' }, DEFAULT_THEME)!, 0.5))
    expect(tinted).not.toBe(resolveColor({ theme: '5' }, DEFAULT_THEME))
  })

  it("uses the sheet's saved default column width", async () => {
    const workbook = await workbookWith({
      name: 'S',
      format: 'defaultColWidth="20" defaultRowHeight="15"',
      rows: '<row r="1"><c r="A1"><v>1</v></c></row>',
    })
    expect(workbook.sheets[0].columnWidths[1]).toBeGreaterThan(100)
  })

  it('reads a formatted number colour', () => {
    expect(formatCell(-5, '0.00;[Red](0.00)', { date1904: false })).toMatchObject({
      display: '(5.00)',
      color: 'rgb(255, 0, 0)',
    })
    expect(formatCell(5, '[Color10]0.00', { date1904: false })?.color).toBe('rgb(255, 0, 0)')
    expect(formatCell(5, '[Purple]0.00', { date1904: false })?.color).toBeUndefined()
  })
})
