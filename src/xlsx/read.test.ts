import { describe, expect, it } from 'vitest'
import { cellKey } from '../model/types'
import { buildZip } from '../test/zip-builder'
import { buildWorkbook } from '../test/workbook-builder'
import { forceYieldClock } from '../test/clock'
import { readXlsx } from './read'

const WRAP_CELL =
  '<c s="1" t="inlineStr"><is><t>a wrapped value worth measuring</t></is></c>'
const WRAP_STYLES =
  '<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="1"><font><sz val="11"/></font></fonts>' +
  '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
  '<borders count="1"><border/></borders>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1">' +
  '<alignment wrapText="1"/></xf></cellXfs></styleSheet>'

function largeWrappedWorkbook(): Uint8Array {
  const row = `<row>${WRAP_CELL.repeat(50)}</row>`
  return buildWorkbook([{ name: 'Large', rows: row.repeat(400) }], {
    parts: { 'xl/styles.xml': WRAP_STYLES },
  })
}

const workbookPart = (inner: string) =>
  `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${inner}</sheets></workbook>`

const relsPart = (inner: string) =>
  `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${inner}</Relationships>`

describe('reading a workbook', () => {
  it('shows text, numbers, booleans and errors where they belong', async () => {
    const bytes = buildWorkbook([
        {
          name: 'Types',
          rows:
            '<row r="2"><c r="B2" t="s"><v>0</v></c><c r="C2"><v>42.5</v></c>' +
            '<c r="D2" t="b"><v>1</v></c><c r="E2" t="e"><v>#DIV/0!</v></c></row>',
        },
      ],
      { shared: ['hello'] },
    )

    const workbook = await readXlsx(bytes)
    const cells = workbook.sheets[0].cells

    expect(cells.get(cellKey(2, 2))).toMatchObject({ type: 'text', display: 'hello' })
    expect(cells.get(cellKey(2, 3))).toMatchObject({ type: 'number', display: '42.5' })
    expect(cells.get(cellKey(2, 4))).toMatchObject({ type: 'boolean', display: 'TRUE' })
    expect(cells.get(cellKey(2, 5))).toMatchObject({ type: 'error', display: '#DIV/0!' })
  })

  it('converts ISO date cells to date serials with their style format', async () => {
    const styles =
      '<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="1"><font><sz val="11"/></font></fonts>' +
      '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
      '<borders count="1"><border/></borders>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
      '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/></cellXfs>' +
      '</styleSheet>'
    const bytes = buildWorkbook(
      [
        {
          name: 'Dates',
          rows:
            '<row r="1">' +
            '<c r="A1" s="1" t="d"><v>1990-01-01</v></c>' +
            '<c r="B1" t="d"><v>1990-01-01T12:00:00</v></c>' +
            '</row>',
        },
      ],
      { parts: { 'xl/styles.xml': styles } },
    )

    const cells = (await readXlsx(bytes)).sheets[0].cells

    expect(cells.get(cellKey(1, 1))).toMatchObject({
      type: 'number',
      value: 32874,
      display: '1/1/1990',
    })
    expect(cells.get(cellKey(1, 2))?.value).toBeCloseTo(32874.5)
  })

  it('reads boolean cells written as true/false as well as 1/0', async () => {
    const bytes = buildWorkbook([
      {
        name: 'Booleans',
        rows:
          '<row r="1">' +
          '<c r="A1" t="b"><v>true</v></c>' +
          '<c r="B1" t="b"><v>false</v></c>' +
          '<c r="C1" t="b"><v>1</v></c>' +
          '<c r="D1" t="b"><v>0</v></c>' +
          '</row>',
      },
    ])

    const cells = (await readXlsx(bytes)).sheets[0].cells

    expect(cells.get(cellKey(1, 1))).toMatchObject({ type: 'boolean', value: true, display: 'TRUE' })
    expect(cells.get(cellKey(1, 2))).toMatchObject({ type: 'boolean', value: false, display: 'FALSE' })
    expect(cells.get(cellKey(1, 3))).toMatchObject({ type: 'boolean', value: true, display: 'TRUE' })
    expect(cells.get(cellKey(1, 4))).toMatchObject({ type: 'boolean', value: false, display: 'FALSE' })
  })

  it('leaves a cell with an empty stored value empty', async () => {
    const bytes = buildWorkbook([
      {
        name: 'Empty',
        rows:
          '<row r="1">' +
          '<c r="A1" t="n"><v></v></c>' +
          '<c r="B1"><v></v></c>' +
          '<c r="C1" t="str"><f>A1</f><v></v></c>' +
          '</row>',
      },
    ])

    const cells = (await readXlsx(bytes)).sheets[0].cells

    expect(cells.has(cellKey(1, 1))).toBe(false)
    expect(cells.has(cellKey(1, 2))).toBe(false)
    expect(cells.get(cellKey(1, 3))).toMatchObject({ type: 'text', value: '', display: '' })
  })

  it('shows nothing in a cell the file leaves empty', async () => {
    const bytes = buildWorkbook([
      {
        name: 'Gaps',
        rows: '<row r="1"><c r="A1"><v>1</v></c></row><row r="3"><c r="C3"><v>3</v></c></row>',
      },
    ])

    const { cells } = (await readXlsx(bytes)).sheets[0]

    expect(cells.has(cellKey(1, 2))).toBe(false)
    expect(cells.has(cellKey(2, 1))).toBe(false)
    expect(cells.get(cellKey(3, 3))?.display).toBe('3')
  })

  it("shows a formula's stored result rather than its formula", async () => {
    const bytes = buildWorkbook([
      { name: 'Formula', rows: '<row r="1"><c r="A1"><f>SUM(B1:B2)</f><v>3</v></c></row>' },
    ])

    const cells = [...(await readXlsx(bytes)).sheets[0].cells.values()]

    expect(cells).toHaveLength(1)
    expect(cells[0].display).toBe('3')
    expect(cells[0].formula).toBe(true)
    expect(JSON.stringify(cells)).not.toContain('SUM')
  })

  it('lists the visible sheets in the file order', async () => {
    const bytes = buildWorkbook([
      { name: 'First' },
      { name: 'Second' },
      { name: 'Third' },
    ])

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['First', 'Second', 'Third'])
  })

  it('marks a sheet the file hides', async () => {
    const bytes = buildWorkbook([{ name: 'Shown' }, { name: 'Held', hidden: true }])

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets.map((sheet) => sheet.hidden)).toEqual([false, true])
  })

  it('decodes OOXML hex escapes in sheet names and text once', async () => {
    const bytes = buildWorkbook(
      [
        {
          name: 'Line_x000A_Break',
          rows:
            '<row r="1">' +
            '<c r="A1" t="inlineStr"><is><t>one_x000D_two</t></is></c>' +
            '<c r="B1" t="s"><v>0</v></c>' +
            '<c r="C1" t="str"><f>A1</f><v>cached_x000A_value</v></c>' +
            '<c r="D1" t="inlineStr"><is><t>_x005F_x000A_</t></is></c>' +
            '<c r="E1" t="inlineStr"><is><t>_x000D_\r\nend</t></is></c>' +
            '</row>',
        },
      ],
      { shared: ['shared_x000A_value'] },
    )

    const workbook = await readXlsx(bytes)
    const sheet = workbook.sheets[0]

    expect(sheet.name).toBe('Line\nBreak')
    expect(sheet.cells.get(cellKey(1, 1))).toMatchObject({
      type: 'text',
      value: 'one\rtwo',
      display: 'one\rtwo',
    })
    expect(sheet.cells.get(cellKey(1, 2))?.value).toBe('shared\nvalue')
    expect(sheet.cells.get(cellKey(1, 3))).toMatchObject({
      type: 'text',
      value: 'cached\nvalue',
      display: 'cached\nvalue',
    })
    expect(sheet.cells.get(cellKey(1, 4))?.value).toBe('_x000A_')
    expect(sheet.cells.get(cellKey(1, 5))?.value).toBe('\r\nend')
  })

  it('reads a cell whose reference the file omits', async () => {
    const bytes = buildWorkbook([
      {
        name: 'Implicit',
        rows: '<row><c><v>1</v></c><c><v>2</v></c></row><row><c><v>3</v></c></row>',
      },
    ])

    const { cells } = (await readXlsx(bytes)).sheets[0]

    expect(cells.get(cellKey(1, 1))?.display).toBe('1')
    expect(cells.get(cellKey(1, 2))?.display).toBe('2')
    expect(cells.get(cellKey(2, 1))?.display).toBe('3')
  })

  it('falls back to sequential columns for non-A1 cell references', async () => {
    const bytes = buildWorkbook([
      {
        name: 'Odd refs',
        rows:
          '<row r="1"><c r="1_1"><v>10</v></c><c r="2_1"><v>20</v></c></row>' +
          '<row r="2"><c r="1_2"><v>30</v></c><c r="2_2"><v>40</v></c></row>',
      },
    ])

    const { cells } = (await readXlsx(bytes)).sheets[0]

    expect(cells.get(cellKey(1, 1))?.display).toBe('10')
    expect(cells.get(cellKey(1, 2))?.display).toBe('20')
    expect(cells.get(cellKey(2, 1))?.display).toBe('30')
    expect(cells.get(cellKey(2, 2))?.display).toBe('40')
  })

  it('refuses a workbook beyond a size or cell limit', async () => {
    const bytes = buildWorkbook([
      { name: 'Huge', rows: '<row r="1048577"><c r="A1048577"><v>1</v></c></row>' },
    ])

    await expect(readXlsx(bytes)).rejects.toThrow(/row limit of 1,048,576/)
  })

  it('opens a sheet whose sheet-data tag has an attribute value with a greater-than sign', async () => {
    const bytes = buildWorkbook([{ name: 'Quoted' }], {
      parts: {
        'xl/worksheets/sheet1.xml':
          '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<sheetData note="1>2"><row r="1"><c r="A1"><v>9</v></c></row></sheetData></worksheet>',
      },
    })

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('9')
  })

  it('reads rows through the DOM fallback when the sheet data tag does not match', async () => {
    const bytes = buildWorkbook([{ name: 'Fallback' }], {
      parts: {
        'xl/worksheets/sheet1.xml':
          '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<row r="1"><c r="A1"><v>7</v></c></row></worksheet>',
      },
    })

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('7')
  })

  it('refuses malformed markup inside a sheet as not valid XML', async () => {
    const refuses = (rows: string) =>
      expect(readXlsx(buildWorkbook([{ name: 'S', rows }]))).rejects.toThrow(/not valid XML/)

    await refuses('<row r="1"><c r="A1"><v>a &bogus; b</v></c></row>')
    await refuses('<row r="1"><c r="A1"><v>&#xD800;</v></c></row>')
    await refuses('<row r="1"><c r="A1" t="inlineStr"><is><t>broken</is></c></row>')
    await refuses(
      '<row r="1"><c r="A1" t="inlineStr"><is><r><rPr><b val=1/></rPr><t>x</t></r></is></c></row>',
    )
    await refuses('<row r="1"><c r="A1" r="B1"><v>1</v></c></row>')
  })

  it('opens a workbook whose parts use a namespace prefix', async () => {
    const bytes = buildZip([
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
          '<x:sheetData><x:row r="1"><x:c r="A1" t="inlineStr"><x:is><x:t>prefixed value</x:t></x:is></x:c></x:row></x:sheetData>' +
          '</x:worksheet>',
      },
    ])

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Prefixed'])
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('prefixed value')
  })

  it('accepts a workbook relationship that goes up one folder inside the package', async () => {
    const bytes = buildZip([
      {
        name: 'xl/workbook.xml',
        data: workbookPart('<sheet name="S" sheetId="1" r:id="rId1"/>'),
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: relsPart(
          '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/>' +
            '<Relationship Id="rId2" Target="../customXml/item1.xml"/>',
        ),
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data:
          '<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
      },
      { name: 'customXml/item1.xml', data: '<root/>' },
    ])

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1')
  })

  it('refuses a sheet relationship that leaves the package', async () => {
    const bytes = buildZip([
      {
        name: 'xl/workbook.xml',
        data: workbookPart('<sheet name="S" sheetId="1" r:id="rId1"/>'),
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: relsPart('<Relationship Id="rId1" Target="../../sheet1.xml"/>'),
      },
    ])

    await expect(readXlsx(bytes)).rejects.toThrow(/points outside the workbook/)
  })

  it('skips a macro-sheet placeholder with no relationship part', async () => {
    const bytes = buildZip([
      {
        name: 'xl/workbook.xml',
        data: workbookPart(
          '<sheet name="Sheet1" sheetId="1" r:id="rId1"/>' +
            '<sheet name="Module" sheetId="2" r:id=""/>',
        ),
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: relsPart('<Relationship Id="rId1" Target="worksheets/sheet1.xml"/>'),
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data:
          '<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
      },
    ])

    const workbook = await readXlsx(bytes)

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Sheet1'])
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('1')
  })

  it('refuses a part that declares an external entity', async () => {
    const bytes = buildZip([
      { name: 'xl/workbook.xml', data: workbookPart('<sheet name="S" sheetId="1" r:id="rId1"/>') },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: relsPart('<Relationship Id="rId1" Target="worksheets/sheet1.xml"/>'),
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data:
          '<?xml version="1.0"?><!DOCTYPE worksheet [<!ENTITY e SYSTEM "file:///etc/passwd">]>' +
          '<worksheet><sheetData/></worksheet>',
      },
    ])

    await expect(readXlsx(bytes)).rejects.toThrow(/external entity/)
  })

  it('shows no partial sheet when a part cannot be read', async () => {
    const bytes = buildZip([
      {
        name: 'xl/workbook.xml',
        data: workbookPart(
          '<sheet name="Fine" sheetId="1" r:id="rId1"/><sheet name="Missing" sheetId="2" r:id="rId2"/>',
        ),
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: relsPart(
          '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/>' +
            '<Relationship Id="rId2" Target="worksheets/sheet2.xml"/>',
        ),
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data: '<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
      },
    ])

    await expect(readXlsx(bytes)).rejects.toThrow(/sheet2\.xml/)
  })

  it('refuses a file that is not a workbook', async () => {
    await expect(readXlsx(new TextEncoder().encode('a,b,c'))).rejects.toThrow(
      /not a workbook/,
    )
  })

  it('clamps negative column ranges to the sheet bounds', async () => {
    const bytes = buildWorkbook([
      {
        name: 'Columns',
        cols: '<col min="-1000000000" max="10" width="20" customWidth="1" hidden="1"/>',
      },
    ])

    const sheet = (await readXlsx(bytes)).sheets[0]

    expect(sheet.hiddenColumns).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
})

describe('reading external references', () => {
  it('records a workbook that carries external references', async () => {
    const linked = await readXlsx(
      buildWorkbook([{ name: 'Linked' }], { externalLinks: true }),
    )
    expect(linked.hasExternalLinks).toBe(true)

    const plain = await readXlsx(buildWorkbook([{ name: 'Plain' }]))
    expect(plain.hasExternalLinks).toBeUndefined()
  })
})

describe('reading the active sheet', () => {
  it('records the active sheet the workbook names', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'First' }, { name: 'Second' }], { activeTab: 1 }),
    )
    expect(workbook.activeSheet).toBe(1)

    const plain = await readXlsx(buildWorkbook([{ name: 'First' }]))
    expect(plain.activeSheet).toBeUndefined()
  })
})

describe('reading a huge cell', () => {
  it('reads a huge inline string and a huge string formula result', async () => {
    const inline = 'inline text '.repeat(20_000)
    const raw = 'cached &amp; text '.repeat(20_000)
    const bytes = buildWorkbook([
      {
        name: 'Huge',
        rows:
          `<row r="1"><c r="A1" t="inlineStr"><is><t>${inline}</t></is></c>` +
          `<c r="B1" t="str"><f>"B"</f><v>${raw}</v></c></row>`,
      },
    ])

    const sheet = (await readXlsx(bytes)).sheets[0]
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe(inline)
    expect(sheet.cells.get(cellKey(1, 2))?.display).toBe('cached & text '.repeat(20_000))
  })
})

describe('opening a large shared-string table cooperatively', () => {
  const largeShared = () =>
    buildWorkbook(
      [
        {
          name: 'Large',
          rows: '<row r="1"><c r="A1" t="s"><v>0</v></c></row>',
        },
      ],
      {
        shared: Array.from(
          { length: 30_000 },
          (_, index) => `shared-value-${index}-lorem ipsum dolor sit amet`,
        ),
      },
    )
  const LARGE_SHARED = largeShared()

  it('keeps the page interactive while a large shared string table opens', async () => {
    let ticks = 0
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      const workbook = await readXlsx(LARGE_SHARED)
      expect(workbook.sheets[0].cells.get('1:1')?.display).toMatch(/^shared-value-0-/)
    } finally {
      clearTimeout(timer)
    }
    expect(ticks).toBeGreaterThan(0)
  })

  it('stops reading a shared string table when its signal aborts', async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 0)
    try {
      await expect(
        readXlsx(LARGE_SHARED, { signal: controller.signal }),
      ).rejects.toMatchObject({ name: 'AbortError' })
    } finally {
      clearTimeout(timer)
    }
  })
})

describe('opening a large sheet cooperatively', () => {
  it('keeps the page interactive while a large workbook opens', async () => {
    const bytes = largeWrappedWorkbook()
    const total = 400 * 50
    const wrappedText = 'a wrapped value worth measuring'
    let cells = 0
    let ticks = 0
    let tickedBeforeLast = false
    const restore = forceYieldClock()

    try {
      await readXlsx(bytes, {
        measureText: (text) => {
          if (text === wrappedText) {
            if (cells === 0) {
              setTimeout(() => {
                ticks += 1
              }, 0)
            }
            cells += 1
            if (cells === total) tickedBeforeLast = ticks > 0
          }
          return text.length * 7
        },
      })
    } finally {
      restore()
    }

    expect(cells).toBe(total)
    expect(ticks).toBeGreaterThan(0)
    expect(tickedBeforeLast).toBe(true)
  })

  it('stops reading a large sheet when its signal aborts', async () => {
    const bytes = largeWrappedWorkbook()
    const controller = new AbortController()
    let calls = 0

    await expect(
      readXlsx(bytes, {
        signal: controller.signal,
        measureText: (text) => {
          calls += 1
          if (calls === 1000) controller.abort()
          return text.length * 7
        },
      }),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })
})
