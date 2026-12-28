import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { cellKey } from '../model/types'
import { readXlsx } from './read'
import { safeLink } from './links'

const sheet = (links: string) =>
  '<?xml version="1.0"?>' +
  '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<sheetData>' +
  '<row r="1"><c r="A1" t="inlineStr"><is><t>one</t></is></c></row>' +
  '<row r="2"><c r="B2" t="inlineStr"><is><t>two</t></is></c></row>' +
  '<row r="3"><c r="C3" t="inlineStr"><is><t>three</t></is></c></row>' +
  '</sheetData>' +
  `<hyperlinks>${links}</hyperlinks>` +
  '</worksheet>'

function workbookWith(links: string, targets: { id: string; target: string }[]) {
  return buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/worksheets/sheet1.xml': sheet(links),
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        targets
          .map(
            (item) =>
              `<Relationship Id="${item.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${item.target}" TargetMode="External"/>`,
          )
          .join('') +
        '</Relationships>',
    },
  })
}

describe('reading a link', () => {
  it('draws a linked cell as a link', async () => {
    const workbook = await readXlsx(
      workbookWith('<hyperlink ref="A1" r:id="rId1"/>', [
        { id: 'rId1', target: 'https://example.com/ticket/1' },
      ]),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.link).toBe(
      'https://example.com/ticket/1',
    )
  })

  it('refuses a target with another scheme', async () => {
    const workbook = await readXlsx(
      workbookWith('<hyperlink ref="B2" r:id="rId1"/>', [
        { id: 'rId1', target: 'javascript:alert(1)' },
      ]),
    )

    const cell = workbook.sheets[0].cells.get(cellKey(2, 2))
    expect(cell?.link).toBeUndefined()
    expect(cell?.display).toBe('two')
  })

  it('accepts only the three schemes, after trimming', () => {
    expect(safeLink(' https://example.com ')).toBe('https://example.com')
    expect(safeLink('http://example.com')).toBe('http://example.com')
    expect(safeLink('mailto:someone@example.com')).toBe('mailto:someone@example.com')
    expect(safeLink('javascript:alert(1)')).toBeNull()
    expect(safeLink('data:text/html,hi')).toBeNull()
    expect(safeLink('file:///etc/passwd')).toBeNull()
    expect(safeLink('/relative/path')).toBeNull()
    expect(safeLink('')).toBeNull()
  })

  it('reads a reference to another cell as an internal link', async () => {
    const workbook = await readXlsx(workbookWith('<hyperlink ref="C3" location="S!A1"/>', []))
    const cell = workbook.sheets[0].cells.get(cellKey(3, 3))

    expect(cell?.link).toBeUndefined()
    expect(cell?.internalLink).toEqual({ sheet: 'S', row: 1, column: 1 })
  })

  it('reads a quoted sheet name and an absolute reference in a location', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'My Sheet' }, { name: 'S' }], {
        parts: {
          'xl/worksheets/sheet2.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetData>' +
            '<row r="3"><c r="C3" t="inlineStr"><is><t>jump</t></is></c></row></sheetData>' +
            '<hyperlinks><hyperlink ref="C3" location="\'My Sheet\'!$B$2"/></hyperlinks></worksheet>',
        },
      }),
    )

    expect(workbook.sheets[1].cells.get(cellKey(3, 3))?.internalLink).toEqual({
      sheet: 'My Sheet',
      row: 2,
      column: 2,
    })
  })

  it('drops internals links to unknown, hidden or out-of-bounds targets', async () => {
    const unknown = await readXlsx(workbookWith('<hyperlink ref="C3" location="Missing!A1"/>', []))
    expect(unknown.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toBeUndefined()

    const hidden = await readXlsx(
      buildWorkbook([{ name: 'Visible' }, { name: 'Secret', hidden: true }], {
        parts: {
          'xl/worksheets/sheet1.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>hidden</t></is></c></row></sheetData>' +
            '<hyperlinks><hyperlink ref="A1" location="Secret!A1"/></hyperlinks></worksheet>',
        },
      }),
    )
    expect(hidden.sheets[0].cells.get(cellKey(1, 1))?.internalLink).toBeUndefined()

    const outside = await readXlsx(workbookWith('<hyperlink ref="C3" location="S!A500"/>', []))
    expect(outside.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toBeUndefined()
  })

  it('ignores a location with no sheet or a malformed reference', async () => {
    const none = await readXlsx(workbookWith('<hyperlink ref="C3" location="A1"/>', []))
    expect(none.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toBeUndefined()

    const malformed = await readXlsx(workbookWith('<hyperlink ref="C3" location="S!A0"/>', []))
    expect(malformed.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toBeUndefined()
  })

  it('follows a link that names a defined name', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'Home' }, { name: 'Lesson Sheet' }], {
        definedNames: [{ name: 'C1LessonTitle', target: "'Lesson Sheet'!$B$2" }],
        parts: {
          'xl/worksheets/sheet1.xml': sheet(
            '<hyperlink ref="C3" location="C1LessonTitle"/>',
          ),
        },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toEqual({
      sheet: 'Lesson Sheet',
      row: 2,
      column: 2,
    })
  })

  it('uses the first cell of a defined range', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'Home' }, { name: 'Target' }], {
        definedNames: [{ name: 'Block', target: "'Target'!$C$4:$E$9" }],
        parts: {
          'xl/worksheets/sheet1.xml': sheet('<hyperlink ref="C3" location="Block"/>'),
        },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toEqual({
      sheet: 'Target',
      row: 4,
      column: 3,
    })
  })

  it("prefers a defined name scoped to the link's sheet", async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'Home' }, { name: 'Other' }], {
        definedNames: [
          { name: 'Jump', target: "'Home'!$A$1" },
          { name: 'Jump', target: "'Other'!$C$3", localSheetId: 0 },
          { name: 'Jump', target: "'Other'!$D$4", localSheetId: 1 },
        ],
        parts: {
          'xl/worksheets/sheet1.xml': sheet('<hyperlink ref="C3" location="Jump"/>'),
          'xl/worksheets/sheet2.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>other</t></is></c></row></sheetData>' +
            '<hyperlinks><hyperlink ref="A1" location="Jump"/></hyperlinks></worksheet>',
        },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toEqual({
      sheet: 'Other',
      row: 3,
      column: 3,
    })
    expect(workbook.sheets[1].cells.get(cellKey(1, 1))?.internalLink).toEqual({
      sheet: 'Other',
      row: 4,
      column: 4,
    })
  })

  it('leaves a broken defined name as plain text', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        definedNames: [
          { name: 'Broken', target: '#REF!' },
          { name: 'MissingSheet', target: 'Nowhere!$A$1' },
        ],
        parts: {
          'xl/worksheets/sheet1.xml': sheet(
            '<hyperlink ref="A1" location="Broken"/><hyperlink ref="B2" location="MissingSheet"/><hyperlink ref="C3" location="Unknown"/>',
          ),
        },
      }),
    )

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.internalLink).toBeUndefined()
    expect(workbook.sheets[0].cells.get(cellKey(2, 2))?.internalLink).toBeUndefined()
    expect(workbook.sheets[0].cells.get(cellKey(3, 3))?.internalLink).toBeUndefined()
  })
})
