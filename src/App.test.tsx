import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWorkbook } from './read'
import { buildWorkbook } from './test/workbook-builder'
import { App } from './App'

function workbookFile(
  sheets: Parameters<typeof buildWorkbook>[0],
  name = 'book.xlsx',
  options: Parameters<typeof buildWorkbook>[1] = {},
) {
  return new File([buildWorkbook(sheets, options) as BlobPart], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

async function chooseFile(file: File) {
  const input = document.querySelector('input[type="file"]')
  if (!input) throw new Error('the picker is missing')
  // applyAccept: false, because the browser is told .xlsx and this test is about
  // what happens to a file that arrives anyway.
  await userEvent.upload(input as HTMLInputElement, file, { applyAccept: false })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('opening a workbook', () => {
  it('shows the first sheet of a chosen workbook', async () => {
    render(<App />)

    await chooseFile(
      workbookFile(
        [{ name: 'Sheet1', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>from the file</t></is></c></row>' }],
        'one.xlsx',
      ),
    )

    expect(await screen.findByText('from the file', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
  })

  it('shows the active sheet a workbook names', async () => {
    render(<App />)

    await chooseFile(
      workbookFile(
        [
          { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>first sheet</t></is></c></row>' },
          { name: 'Second', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>second sheet</t></is></c></row>' },
        ],
        'active.xlsx',
        { activeTab: 1 },
      ),
    )

    expect(await screen.findByText('second sheet', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(screen.queryByText('first sheet', { selector: '[data-testid="cell"] span' })).not.toBeInTheDocument()
  })

  it('lets the picker choose both modern and legacy workbooks', async () => {
    render(<App />)

    const input = document.querySelector('input[type="file"]')
    expect(input?.getAttribute('accept')).toBe('.xlsx,.xls')
  })

  it('reports a file that is not a workbook', async () => {
    render(<App />)

    await chooseFile(new File(['a,b,c\n1,2,3'], 'notes.csv', { type: 'text/csv' }))

    expect(await screen.findByText('This file cannot be read')).toBeInTheDocument()
    expect(screen.queryAllByTestId('cell')).toHaveLength(0)
  })

  it('sends no part of the workbook over the network', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const openSpy = vi.spyOn(XMLHttpRequest.prototype, 'open')

    render(<App />)
    await chooseFile(
      workbookFile(
        [{ name: 'Sheet1', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>private</t></is></c></row>' }],
        'secret.xlsx',
      ),
    )

    expect(await screen.findByText('private', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('shows that a workbook is opening while it reads', async () => {
    render(<App />)
    const bytes = buildWorkbook([
      { name: 'Slow', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>slow value</t></is></c></row>' },
    ])
    const file = new File([bytes as BlobPart], 'slow.xlsx')
    const buffer = bytes.slice().buffer as ArrayBuffer
    let release!: (value: ArrayBuffer) => void
    Object.defineProperty(file, 'arrayBuffer', {
      value: () => new Promise<ArrayBuffer>((resolve) => { release = resolve }),
    })

    await chooseFile(file)

    const opening = await screen.findByTestId('opening')
    expect(opening).toHaveTextContent(/Opening slow\.xlsx/)
    expect(screen.queryByText('No workbook open.')).not.toBeInTheDocument()

    release(buffer)

    expect(await screen.findByText('slow value', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(screen.queryByTestId('opening')).not.toBeInTheDocument()
  })

  it('opens the newer workbook when another is still opening', async () => {
    render(<App />)
    const firstBytes = buildWorkbook([
      { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>first value</t></is></c></row>' },
    ])
    const first = new File([firstBytes as BlobPart], 'first.xlsx')
    const firstBuffer = firstBytes.slice().buffer as ArrayBuffer
    let release!: (value: ArrayBuffer) => void
    Object.defineProperty(first, 'arrayBuffer', {
      value: () => new Promise<ArrayBuffer>((resolve) => { release = resolve }),
    })

    await chooseFile(first)
    expect(await screen.findByTestId('opening')).toHaveTextContent(/Opening first\.xlsx/)

    await chooseFile(
      workbookFile(
        [{ name: 'Second', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>second value</t></is></c></row>' }],
        'second.xlsx',
      ),
    )
    expect(await screen.findByText('second value', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Second' })).toBeInTheDocument()

    release(firstBuffer)
    await waitFor(() => expect(screen.queryByTestId('opening')).not.toBeInTheDocument())
    expect(screen.queryByText('first value', { selector: '[data-testid="cell"] span' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Second' })).toBeInTheDocument()
  })
})

describe('the sheet tabs', () => {
  const threeSheets = [
    { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>one</t></is></c></row>' },
    { name: 'Second', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>two</t></is></c></row>' },
    { name: 'Held', hidden: true, rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>three</t></is></c></row>' },
  ]

  it("lists the visible sheets in the file's order", async () => {
    render(<App />)
    await chooseFile(workbookFile(threeSheets))

    const tabs = await screen.findAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['First', 'Second'])
  })

  it('omits a hidden sheet from the list', async () => {
    render(<App />)
    await chooseFile(workbookFile(threeSheets))

    expect(await screen.findByRole('tab', { name: 'First' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Held' })).not.toBeInTheDocument()
  })

  it('gives the sheet tabs square corners', async () => {
    render(<App />)
    await chooseFile(workbookFile(threeSheets))

    await screen.findAllByRole('tab')
    const root = document.querySelector('.mantine-Tabs-root') as HTMLElement | null
    expect(root?.style.getPropertyValue('--tabs-radius')).toBe('0rem')
  })

  it('keeps the sheet tab strip compact', async () => {
    render(<App />)
    await chooseFile(workbookFile(threeSheets))

    const tabs = await screen.findAllByRole('tab')
    expect(tabs[0].style.height).toBe('32px')
    expect(tabs[0].style.padding).toBe('0px 11px')
    expect(tabs[0].style.fontSize).toBe('13px')
  })

  it('shows the sheet the user selects', async () => {
    render(<App />)
    await chooseFile(workbookFile(threeSheets))

    expect(await screen.findByText('one', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Second' }))
    expect(await screen.findByText('two', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
  })
})
describe('the name and value bar', () => {
  const wide =
    '<row r="1"><c r="A1" t="inlineStr"><is><t>a value much wider than any column here</t></is></c></row>' +
    '<row r="2"><c r="C2" t="inlineStr"><is><t>third</t></is></c></row>'

  it('shows the reference of the selected cell', async () => {
    render(<App />)
    await chooseFile(workbookFile([{ name: 'Sheet1', rows: wide }]))

    const cell = await waitFor(() => {
      const found = document.querySelector('[data-testid="cell"][data-row="2"][data-column="3"]')
      if (!found) throw new Error('cell is not drawn yet')
      return found
    })
    await userEvent.pointer({ keys: '[MouseLeft]', target: cell })

    expect(screen.getByTestId('cell-name').textContent?.replace(/\s/g, '')).toBe('C2')
  })

  it('keeps the coordinate at the top and puts the search button after zoom', async () => {
    render(<App />)
    await chooseFile(workbookFile([{ name: 'Sheet1', rows: wide }]))
    await screen.findByTestId('cell-name')

    const row = screen.getByTestId('name-and-value')
    expect(row.style.alignItems).toBe('flex-start')
    expect(screen.getByTestId('cell-name').style.height).toBe('28px')

    const bottom = screen.getByTestId('bottom-bar')
    const zoom = screen.getByTestId('zoom-controls')
    const toggle = screen.getByRole('button', { name: 'Search' })
    expect(bottom.children[1]).toBe(zoom)
    expect(bottom.lastElementChild).toBe(screen.getByTestId('search-toggle-wrap'))
    expect(bottom.lastElementChild).toContainElement(toggle)
    expect(row).not.toContainElement(toggle)
    expect(screen.queryByLabelText('Find')).not.toBeInTheDocument()

    fireEvent.click(toggle)

    expect(await screen.findByTestId('search-action-bar')).toContainElement(
      await screen.findByLabelText('Find'),
    )
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('search-count').style.minWidth).toBe('')
    expect(screen.getByTestId('search-count').style.textAlign).toBe('left')
  })

  it('shows the full text of the selected cell even when the cell clips it', async () => {
    render(<App />)
    await chooseFile(workbookFile([{ name: 'Sheet1', rows: wide }]))

    const cell = await waitFor(() => {
      const found = document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]')
      if (!found) throw new Error('cell is not drawn yet')
      return found
    })
    await userEvent.pointer({ keys: '[MouseLeft]', target: cell })

    expect(screen.getByTestId('cell-value').textContent).toBe(
      'a value much wider than any column here',
    )
  })

  it('follows the selection when it moves by keyboard', async () => {
    render(<App />)
    await chooseFile(workbookFile([{ name: 'Sheet1', rows: wide }]))
    await screen.findAllByText('a value much wider than any column here')

    const viewport = screen.getByTestId('viewport')
    await userEvent.click(viewport)
    await userEvent.keyboard('{ArrowRight}')

    expect(screen.getByTestId('cell-name').textContent?.replace(/\s/g, '')).toBe('B1')
  })

  it('draws the sheet tabs below the sheet', async () => {
    render(<App />)
    await chooseFile(
      workbookFile([
        { name: 'First', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' },
        { name: 'Second', rows: '<row r="1"><c r="A1"><v>2</v></c></row>' },
      ]),
    )

    const tabs = (await screen.findByRole('tablist')).closest('div[class]') ?? screen.getByRole('tablist')
    const grid = screen.getByTestId('viewport')

    expect(tabs.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })
})
describe('a picture the browser cannot draw', () => {
  const drawing =
    '<?xml version="1.0"?>' +
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
    ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<xdr:twoCellAnchor>' +
    '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
    '<xdr:to><xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>3</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
    '<xdr:pic><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill></xdr:pic>' +
    '</xdr:twoCellAnchor></xdr:wsDr>'

  const workbookWithPicture = (name: string) =>
    new File(
      [
        buildWorkbook([{ name: 'Sheet1', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
          parts: {
            'xl/worksheets/_rels/sheet1.xml.rels':
              '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
              '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
              '</Relationships>',
            'xl/drawings/drawing1.xml': drawing,
            'xl/drawings/_rels/drawing1.xml.rels':
              '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
              '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.emf"/>' +
              '</Relationships>',
            'xl/media/image1.emf': new Uint8Array([1, 2, 3, 4]),
          },
        }) as BlobPart,
      ],
      name,
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    )

  it('says how many pictures it could not draw', async () => {
    render(<App />)
    await chooseFile(workbookWithPicture('emf.xlsx'))

    const notice = await screen.findByTestId('picture-notice')
    expect(notice.textContent).toContain('1 picture')
    expect(notice.textContent).toContain('cannot be')
  })

  it('says nothing when every picture drew', async () => {
    render(<App />)
    await chooseFile(workbookFile([{ name: 'Sheet1', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }]))

    await screen.findByTestId('cell-name')
    expect(screen.queryByTestId('picture-notice')).toBeNull()
  })
})

describe('a shape the product does not draw', () => {
  it('says how many shapes it could not draw', async () => {
    const drawing =
      '<?xml version="1.0"?>' +
      '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
      ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<xdr:twoCellAnchor>' +
      '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
      '<xdr:to><xdr:col>1</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
      '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="star5"><a:avLst/></a:prstGeom></xdr:spPr></xdr:sp>' +
      '</xdr:twoCellAnchor></xdr:wsDr>'

    const file = new File(
      [
        buildWorkbook([{ name: 'Sheet1', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
          parts: {
            'xl/worksheets/_rels/sheet1.xml.rels':
              '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
              '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
              '</Relationships>',
            'xl/drawings/drawing1.xml': drawing,
          },
        }) as BlobPart,
      ],
      'star.xlsx',
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    )

    render(<App />)
    await chooseFile(file)

    const notice = await screen.findByTestId('picture-notice')
    expect(notice.textContent).toContain('1 shape')
    expect(notice.textContent).toContain('cannot be')
  })
})
describe('a sheet tab colour', () => {
  const sheetWith = (sheetPr: string) =>
    '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    sheetPr +
    '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>'

  const file = () =>
    new File(
      [
        buildWorkbook(
          [
            { name: 'Green' },
            { name: 'Plain' },
          ],
          { parts: { 'xl/worksheets/sheet1.xml': sheetWith('<sheetPr><tabColor rgb="FF00B050"/></sheetPr>') } },
        ) as BlobPart,
      ],
      'tabs.xlsx',
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    )

  it('draws the colour the file gives a sheet tab', async () => {
    render(<App />)
    await chooseFile(file())

    const tabs = await screen.findAllByRole('tab')
    expect(tabs[0].querySelector('[data-testid="tab-colour"]')).not.toBeNull()
    // The selected tab keeps the underline style and is not filled.
    expect(tabs[0].style.backgroundColor).toBe('')
  })

  it('draws no colour for a tab the file leaves uncoloured', async () => {
    render(<App />)
    await chooseFile(file())

    const tabs = await screen.findAllByRole('tab')
    expect(tabs[1].querySelector('[data-testid="tab-colour"]')).toBeNull()
    expect(tabs[1].style.backgroundColor).toBe('')
  })

  it('fills an unselected coloured tab and keeps the underline only on the selected one', async () => {
    render(<App />)
    await chooseFile(file())

    const tabs = await screen.findAllByRole('tab')
    await userEvent.click(tabs[1])

    expect(tabs[0].querySelector('[data-testid="tab-colour"]')).toBeNull()
    expect(tabs[0].style.backgroundColor).toBe('rgb(0, 176, 80)')
    expect(tabs[0].style.color).toBe('rgb(255, 255, 255)')
    expect(tabs[1].querySelector('[data-testid="tab-colour"]')).toBeNull()
    expect(tabs[1].style.backgroundColor).toBe('')
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
  })
})
describe('a protected sheet tab', () => {
  const file = () =>
    new File(
      [
        buildWorkbook(
          [
            { name: 'Locked' },
            { name: 'Open' },
          ],
          {
            parts: {
              'xl/worksheets/sheet1.xml':
                '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
                '<sheetPr><tabColor rgb="FF00B050"/></sheetPr>' +
                '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>' +
                '<sheetProtection sheet="1" objects="1" scenarios="1"/></worksheet>',
            },
          },
        ) as BlobPart,
      ],
      'locked.xlsx',
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    )

  it('draws a lock on a protected sheet tab', async () => {
    render(<App />)
    await chooseFile(file())

    const tabs = await screen.findAllByRole('tab')
    expect(tabs[0].querySelector('[data-testid="tab-lock"]')).not.toBeNull()
    expect(tabs[0].querySelector('[data-testid="tab-colour"]')).toBeNull()
    expect(tabs[0].style.backgroundColor).toBe('')
    expect(tabs[1].querySelector('[data-testid="tab-lock"]')).toBeNull()

    // Unselected, the protected tab stays neutral and keeps its lock.
    await userEvent.click(tabs[1])
    expect(tabs[0].querySelector('[data-testid="tab-lock"]')).not.toBeNull()
    expect(tabs[0].style.backgroundColor).toBe('')
  })
})

describe('a workbook with many sheets', () => {
  it('keeps the sheet tabs on one line when they do not all fit', async () => {
    const sheets = Array.from({ length: 16 }, (_, index) => ({
      name: `Sheet ${index + 1}`,
      rows: '<row r="1"><c r="A1"><v>1</v></c></row>',
    }))
    render(<App />)
    await chooseFile(workbookFile(sheets))

    const tabs = await screen.findAllByRole('tab')
    expect(tabs).toHaveLength(16)

    const scroller = document.querySelector('.mantine-Scroller-root')
    expect(scroller).not.toBeNull()
    for (const tab of tabs) expect(scroller?.contains(tab)).toBe(true)
  })
})
describe('the zoom controls', () => {
  const workbookWithZoom = (zoom: string | null) =>
    new File(
      [
        buildWorkbook(
          [
            {
              name: 'Sheet1',
              rows: '<row r="1"><c r="A1"><v>1</v></c></row>',
            },
          ],
          {
            parts: {
              'xl/worksheets/sheet1.xml':
                '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
                `<sheetViews><sheetView workbookViewId="0"${zoom ? ` zoomScale="${zoom}"` : ''}/></sheetViews>` +
                '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
            },
          },
        ) as BlobPart,
      ],
      'zoom.xlsx',
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    )

  const cellWidth = () =>
    (document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]') as HTMLElement).style.width

  it('shows the zoom percentage in effect', async () => {
    render(<App />)
    await chooseFile(workbookWithZoom('120'))

    expect((await screen.findByTestId('zoom-level')).textContent).toBe('120%')
  })

  it('zooms the sheet in and out from the corner controls', async () => {
    render(<App />)
    await chooseFile(workbookWithZoom(null))
    const level = await screen.findByTestId('zoom-level')
    expect(level.textContent).toBe('100%')
    const before = parseFloat(cellWidth())

    await userEvent.click(screen.getByTestId('zoom-in'))
    expect(level.textContent).toBe('110%')
    const larger = parseFloat(cellWidth())
    expect(larger).toBeGreaterThan(before)

    await userEvent.click(screen.getByTestId('zoom-out'))
    expect(level.textContent).toBe('100%')
    expect(parseFloat(cellWidth())).toBe(before)
  })
})
describe('the zoom controls and the tab bar', () => {
  it('sits beside the tab scroller in the bottom bar', async () => {
    render(<App />)
    await screen.findByText('No workbook open.')
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, workbookFile([{ name: 'Sheet1', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }]))
    const bar = await screen.findByTestId('bottom-bar')
    expect(bar.contains(screen.getByTestId('zoom-controls'))).toBe(true)
    expect(bar.contains(screen.getByRole('tablist'))).toBe(true)
    const controls = screen.getByTestId('zoom-controls')
    expect(controls.style.position).toBe('')
    expect(controls.style.border).toBe('')
    expect(controls.style.borderRadius).toBe('')
    expect(controls.style.borderLeft).toContain('1px solid')
  })
})

describe('saving a copy from the demo header', () => {
  it('downloads a new workbook with the edited cell', async () => {
    let saved: Blob | null = null
    let download = ''
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob
      return 'blob:demo'
    })
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      download = this.download
    })

    try {
      render(<App />)
      await chooseFile(
        workbookFile(
          [{ name: 'Sheet1', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>before</t></is></c></row>' }],
          'edit.xlsx',
        ),
      )
      const text = await screen.findByText('before', { selector: '[data-testid="cell"] span' })
      const cell = text.closest('[data-testid="cell"]') as HTMLElement
      fireEvent.mouseDown(cell)
      fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'h' })
      const editor = screen.getByTestId('editor')
      fireEvent.change(editor, { target: { value: 'after' } })
      fireEvent.keyDown(editor, { key: 'Enter' })

      await userEvent.click(screen.getByRole('button', { name: 'Save a copy' }))

      await waitFor(() => expect(saved).not.toBeNull())
      const blob = saved as unknown as Blob
      expect(download).toBe('Sheet1-edited.xlsx')
      const read = await readWorkbook(new Uint8Array(await blob.arrayBuffer()))
      expect(read.sheets[0].cells.get('1:1')?.display).toBe('after')
    } finally {
      URL.createObjectURL = originalCreate
      URL.revokeObjectURL = originalRevoke
      click.mockRestore()
    }
  })
})