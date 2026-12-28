import { describe, expect, it } from 'vitest'
import { LIMITS } from '../limits'
import { readWorkbook } from '../read'
import { cellKey } from '../model/types'

const encode = (html: string) => new TextEncoder().encode(html)

const page = (body: string, head = '') =>
  `<html><head>${head}</head><body><table>${body}</table></body></html>`

const metadata = (name: string, hiddenGridlines = false) =>
  `<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>` +
  `<x:Name>${name}</x:Name><x:WorksheetOptions>` +
  (hiddenGridlines ? '<x:DoNotDisplayGridlines/>' : '') +
  `</x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->`

describe('an Excel HTML table export', () => {
  it('opens an HTML table export as a sheet', async () => {
    const workbook = await readWorkbook(
      encode(
        page(
          '<tr><td>Name</td><td>Q1</td></tr><tr><td>North</td><td>12</td></tr>',
          metadata('Budget'),
        ),
      ),
    )

    const sheet = workbook.sheets[0]
    expect(sheet.name).toBe('Budget')
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('Name')
    expect(sheet.cells.get(cellKey(2, 2))?.display).toBe('12')
    expect(sheet.gridlines).toBe(true)
  })

  it('draws the fills, fonts and links the HTML table states', async () => {
    const style =
      '<style>' +
      '.head { background: #ffcc00; color: white; font-weight: 700; text-align: center; ' +
      'vertical-align: middle; white-space: normal; font-family: Arial; font-size: 12pt; }' +
      'td { font-family: Arial; font-size: 10pt; white-space: nowrap; }' +
      'a:link { color: blue; text-decoration: underline; }' +
      '</style>'
    const workbook = await readWorkbook(
      encode(
        page(
          '<tr><td class="head">Head</td>' +
            '<td style="background: lime; font-style: italic; text-decoration: underline">body</td></tr>' +
            '<tr><td><a href="https://example.com/report">Report</a></td>' +
            '<td><a href="javascript:alert(1)">bad</a></td></tr>' +
            '<tr><td><a href="https://example.com/plain"><span style="color:windowtext">plain</span></a></td></tr>',
          style,
        ),
      ),
    )

    const sheet = workbook.sheets[0]
    const head = workbook.styles[sheet.cells.get(cellKey(1, 1))!.style]
    expect(head.fill).toBe('rgb(255, 204, 0)')
    expect(head.color).toBe('rgb(255, 255, 255)')
    expect(head.bold).toBe(true)
    expect(head.align).toBe('center')
    expect(head.valign).toBe('middle')
    expect(head.wrap).toBe(true)
    expect(head.family).toBe('Arial')
    expect(head.size).toBe(12)

    const body = workbook.styles[sheet.cells.get(cellKey(1, 2))!.style]
    expect(body.fill).toBe('rgb(0, 255, 0)')
    expect(body.italic).toBe(true)
    expect(body.underline).toBe(true)

    const link = sheet.cells.get(cellKey(2, 1))!
    expect(link.display).toBe('Report')
    expect(link.link).toBe('https://example.com/report')
    const linkStyle = workbook.styles[link.style]
    expect(linkStyle.color).toBe('rgb(0, 0, 255)')
    expect(linkStyle.underline).toBe(true)

    const bad = sheet.cells.get(cellKey(2, 2))!
    expect(bad.display).toBe('bad')
    expect(bad.link).toBeUndefined()

    const plain = sheet.cells.get(cellKey(3, 1))!
    expect(plain.link).toBe('https://example.com/plain')
    expect(workbook.styles[plain.style].color).toBe('rgb(0, 0, 0)')
  })

  it('draws the spans and sizes the HTML table states', async () => {
    const workbook = await readWorkbook(
      encode(
        page(
          '<col width="96" style="width:72pt">' +
            '<col span="2" width="48" style="width:36pt">' +
            '<tr height="34" style="height:25.5pt">' +
            '<td colspan="2" rowspan="2">wide</td><td>c</td></tr>' +
            '<tr><td>d</td></tr>',
        ),
      ),
    )

    const sheet = workbook.sheets[0]
    expect(sheet.merges).toEqual([{ r1: 1, c1: 1, r2: 2, c2: 2 }])
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('wide')
    expect(sheet.cells.get(cellKey(1, 3))?.display).toBe('c')
    expect(sheet.cells.get(cellKey(2, 3))?.display).toBe('d')
    expect(sheet.rowHeights[1]).toBe(34)
    expect(sheet.columnWidths.slice(1, 4)).toEqual([96, 48, 48])
  })

  it('hides the gridlines an HTML export hides', async () => {
    const workbook = await readWorkbook(
      encode(
        page(
          '<tr><td>cell</td></tr>',
          metadata('NoLines', true),
        ),
      ),
    )

    expect(workbook.sheets[0].gridlines).toBe(false)
  })

  it('keeps a hidden row hidden and ignores hidden cell text', async () => {
    const workbook = await readWorkbook(
      encode(
        page(
          '<tr><td>shown</td></tr>' +
            '<tr style="display:none"><td>secret</td></tr>' +
            '<tr><td>shown<span style="visibility:hidden"> hidden</span></td></tr>',
        ),
      ),
    )

    const sheet = workbook.sheets[0]
    expect(sheet.hiddenRows).toEqual([2])
    expect(sheet.cells.get(cellKey(3, 1))?.display).toBe('shown')
  })

  it('reads the AutoFilter range an HTML export carries', async () => {
    const workbook = await readWorkbook(
      encode(
        page(
          '<tr><td x:autofilterrange="$A$1:$B$3" x:autofilter="all">Name</td>' +
            '<td x:autofilter="all">Value</td></tr>' +
            '<tr><td>a</td><td>1</td></tr>' +
            '<tr><td>b</td><td>2</td></tr>',
        ),
      ),
    )
    expect(workbook.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 3, c2: 2 }])

    const plain = await readWorkbook(encode(page('<tr><td>Name</td><td>Value</td></tr>')))
    expect(plain.sheets[0].autoFilters).toBeUndefined()

    const oversized = await readWorkbook(
      encode(
        page(
          '<tr><td x:autofilterrange="$A$1:$B$999999999" x:autofilter="all">Name</td>' +
            '<td x:autofilter="all">Value</td></tr>',
        ),
      ),
    )
    expect(oversized.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 100, c2: 2 }])
  })

  it('refuses an HTML export beyond the HTML file size limit', async () => {
    const original = LIMITS.htmlFileBytes
    ;(LIMITS as { htmlFileBytes: number }).htmlFileBytes = 32
    try {
      await expect(
        readWorkbook(encode(page('<tr><td>Name</td></tr>'))),
      ).rejects.toThrow(/HTML file size limit/)
    } finally {
      ;(LIMITS as { htmlFileBytes: number }).htmlFileBytes = original
    }
  })

  it('refuses an HTML table beyond the column or cell limit', async () => {
    await expect(
      readWorkbook(encode(page('<col span="99999999"><tr><td>wide</td></tr>'))),
    ).rejects.toThrow(/column limit/)

    await expect(
      readWorkbook(
        encode(page('<tr><td colspan="16384" rowspan="1000">huge</td></tr>')),
      ),
    ).rejects.toThrow(/cell limit/)
  })

  it('refuses an HTML document that carries no table', async () => {
    await expect(
      readWorkbook(encode('<html><body><p>no table</p></body></html>')),
    ).rejects.toThrow(/HTML without a table/)
  })
})
