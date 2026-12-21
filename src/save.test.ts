import { describe, expect, it } from 'vitest'
import { readZip } from './zip/zip'
import { writeZip } from './zip/write'
import { buildWorkbook } from './test/workbook-builder'
import { buildZip } from './test/zip-builder'
import { readWorkbook } from './read'
import { saveWorkbook } from './save'
import { rewriteSheet } from './xlsx/write'
import { fixture, hasCorpus } from './test/corpus'

const sheetXml = (rows: string) =>
  `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`

describe('the zip writer', () => {
  it('writes entries the reader reads back', async () => {
    const bytes = await writeZip([
      { name: 'a.txt', data: new TextEncoder().encode('hello') },
      { name: 'b.txt', data: new TextEncoder().encode('a longer entry, deflated') },
    ])

    const zip = readZip(bytes)
    expect([...zip.entries.keys()]).toEqual(['a.txt', 'b.txt'])
    expect(new TextDecoder().decode(await zip.read('a.txt'))).toBe('hello')
    expect(new TextDecoder().decode(await zip.read('b.txt'))).toBe('a longer entry, deflated')
  })
})

describe('rewriting a sheet part', () => {
  it('writes a text edit as an inline string', () => {
    const result = rewriteSheet(sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>'), new Map([['1:1', 'hello']]))

    expect(result.skipped).toEqual([])
    expect(result.xml).toContain('t="inlineStr"')
    expect(result.xml).toContain('hello')
  })

  it('writes a number without a type', () => {
    const result = rewriteSheet(sheetXml('<row r="1"><c r="A1" t="inlineStr"><is><t>1</t></is></c></row>'), new Map([['1:1', '42.5']]))

    expect(result.xml).toContain('<v>42.5</v>')
    expect(result.xml).not.toContain('inlineStr')
  })

  it('reports a cell it could not rewrite', () => {
    const result = rewriteSheet(sheetXml('<row r="1"><c r="A1"><v>1</v></c></row>'), new Map([['9:9', 'x']]))

    expect(result.skipped).toEqual(['I9'])
  })
})

describe('saving a copy', () => {
  it('saves a workbook with an edited cell', async () => {
    const original = buildWorkbook([
      { name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' },
    ])

    const saved = await saveWorkbook(original, 'xl/worksheets/sheet1.xml', new Map([['1:1', 'edited']]))
    const workbook = await readWorkbook(saved.bytes)

    expect(saved.skipped).toEqual([])
    expect(workbook.sheets[0].cells.get('1:1')?.display).toBe('edited')
  })

  it('writes an edit into a sheet part written with namespace prefixes', async () => {
    const original = buildZip([
      {
        name: 'xl/workbook.xml',
        data:
          '<?xml version="1.0" encoding="utf-8"?>' +
          '<x:workbook xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
          'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<x:sheets><x:sheet name="Prefixed" sheetId="1" r:id="rId1"/></x:sheets></x:workbook>',
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data:
          '<?xml version="1.0" encoding="utf-8"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '</Relationships>',
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data:
          '<?xml version="1.0" encoding="utf-8"?>' +
          '<x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<x:sheetData><x:row r="1"><x:c r="A1"><x:v>1</x:v></x:c></x:row></x:sheetData>' +
          '</x:worksheet>',
      },
    ])

    const saved = await saveWorkbook(original, 'xl/worksheets/sheet1.xml', new Map([['1:1', 'edited']]))
    const workbook = await readWorkbook(saved.bytes)

    expect(saved.skipped).toEqual([])
    expect(workbook.sheets[0].cells.get('1:1')?.display).toBe('edited')
  })

  it('leaves an untouched part byte for byte', async () => {
    const original = buildWorkbook(
      [{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }],
      { parts: { 'custom/thing.bin': new Uint8Array([1, 2, 3, 4, 5]) } },
    )

    const saved = await saveWorkbook(original, 'xl/worksheets/sheet1.xml', new Map([['1:1', 'x']]))
    const before = await readZip(original).read('custom/thing.bin')
    const after = await readZip(saved.bytes).read('custom/thing.bin')

    expect([...after]).toEqual([...before])
  })

  it('writes only the file the user chooses', async () => {
    const original = buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }])
    const before = [...original]

    const saved = await saveWorkbook(original, 'xl/worksheets/sheet1.xml', new Map([['1:1', 'x']]))

    expect([...original]).toEqual(before)
    expect(saved.bytes).not.toBe(original)
  })

  it('keeps a formula cell at its cached value', async () => {
    const original = buildWorkbook([
      { name: 'S', rows: '<row r="1"><c r="A1"><f>SUM(B1:B2)</f><v>3</v></c></row>' },
    ])

    const saved = await saveWorkbook(original, 'xl/worksheets/sheet1.xml', new Map())
    const workbook = await readWorkbook(saved.bytes)

    expect(workbook.sheets[0].cells.get('1:1')?.display).toBe('3')
    expect(workbook.sheets[0].cells.get('1:1')?.formula).toBe(true)
  })
})

describe.skipIf(!hasCorpus)('the saving rehearsal', () => {
  it('saves every readable workbook with one edit and reads it back', async () => {
    const names = ['formula-showcase', 'twin-modern', 'large-text', 'mac-twin']

    for (const name of names) {
      const original = await fixture('xlsx', name)
      const workbook = await readWorkbook(original)
      const sheet = workbook.sheets[0]
      const first = [...sheet.cells.keys()][0]
      if (!first) continue

      const saved = await saveWorkbook(original, sheet.part, new Map([[first, 'rehearsal']]))
      const again = await readWorkbook(saved.bytes)

      expect(saved.skipped, name).toEqual([])
      expect(again.sheets[0].cells.size, name).toBe(sheet.cells.size)
      expect(again.sheets[0].cells.get(first)?.display, name).toBe('rehearsal')
      expect(again.sheets.length, name).toBe(workbook.sheets.length)
    }
  }, 30000)
})
