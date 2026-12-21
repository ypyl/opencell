import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LIMITS } from '../limits'
import { buildWorkbook, type SheetSpec, type WorkbookOptions } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

function workbookFile(
  sheets: SheetSpec[],
  name = 'book.xlsx',
  options: WorkbookOptions = {},
  type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
) {
  return new File([buildWorkbook(sheets, options) as BlobPart], name, { type })
}

const cellText = (text: string) =>
  screen.findByText(text, { selector: '[data-testid="cell"] span' })

const firstCell = () =>
  document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]') as HTMLElement | null

function editFirstCell(value: string) {
  const cell = firstCell()
  if (!cell) throw new Error('the first cell is not drawn')
  fireEvent.mouseDown(cell)
  fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'h' })
  const editor = screen.getByTestId('editor')
  fireEvent.change(editor, { target: { value } })
  fireEvent.keyDown(editor, { key: 'Enter' })
}

function slowFile(name = 'slow.xlsx') {
  const bytes = buildWorkbook([
    { name: 'Slow', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>slow value</t></is></c></row>' },
  ])
  const file = new File([bytes as BlobPart], name)
  const buffer = bytes.slice().buffer as ArrayBuffer
  let release!: (value: ArrayBuffer) => void
  Object.defineProperty(file, 'arrayBuffer', {
    value: () => new Promise<ArrayBuffer>((resolve) => { release = resolve }),
  })
  return { file, release: () => release(buffer) }
}

function chartWorkbookFile() {
  const drawing =
    '<?xml version="1.0"?>' +
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
    ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
    ' xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<xdr:twoCellAnchor>' +
    '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
    '<xdr:to><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>8</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
    '<xdr:graphicFrame><a:graphic><a:graphicData><c:chart r:id="rId1"/>' +
    '</a:graphicData></a:graphic></xdr:graphicFrame>' +
    '</xdr:twoCellAnchor></xdr:wsDr>'
  const chart =
    '<?xml version="1.0"?>' +
    '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
    '<c:chart><c:plotArea><c:barChart><c:ser><c:val><c:numRef><c:numCache>' +
    '<c:pt idx="0"><c:v>12</c:v></c:pt><c:pt idx="1"><c:v>30</c:v></c:pt>' +
    '</c:numCache></c:numRef></c:val></c:ser></c:barChart></c:plotArea></c:chart></c:chartSpace>'

  return workbookFile([{ name: 'Sheet1', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], 'chart.xlsx', {
    parts: {
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
        '</Relationships>',
      'xl/drawings/drawing1.xml': drawing,
      'xl/drawings/_rels/drawing1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>' +
        '</Relationships>',
      'xl/charts/chart1.xml': chart,
    },
  })
}

describe('the embedded viewer', () => {
  it('shows the first sheet of a file supplied by the host', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>host value</t></is></c></row>' },
        ])}
      />,
    )

    expect(await cellText('host value')).toBeInTheDocument()
  })

  it('shows the active sheet of a file supplied by the host', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [
            { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>first host value</t></is></c></row>' },
            { name: 'Second', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>active host value</t></is></c></row>' },
          ],
          'active.xlsx',
          { activeTab: 1 },
        )}
      />,
    )

    expect(await cellText('active host value')).toBeInTheDocument()
    expect(screen.queryByText('first host value', { selector: '[data-testid="cell"] span' })).not.toBeInTheDocument()
  })

  it('falls back to the first visible sheet when the active sheet is hidden', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [
            { name: 'Hidden', hidden: true, rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>hidden value</t></is></c></row>' },
            { name: 'Visible', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>visible value</t></is></c></row>' },
          ],
          'hidden-active.xlsx',
          { activeTab: 0 },
        )}
      />,
    )

    expect(await cellText('visible value')).toBeInTheDocument()
    expect(screen.queryByText('hidden value', { selector: '[data-testid="cell"] span' })).not.toBeInTheDocument()
  })

  it('shows the sheet tabs and zoom controls inside the embedded viewer', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' },
          { name: 'Second', rows: '<row r="1"><c r="A1"><v>2</v></c></row>' },
        ])}
      />,
    )

    expect(await screen.findByRole('tab', { name: 'First' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Second' })).toBeInTheDocument()
    expect(screen.getByTestId('zoom-controls')).toHaveTextContent('100%')
    expect(screen.getByTestId('bottom-bar')).toContainElement(screen.getByTestId('zoom-controls'))
    expect(screen.getByTestId('bottom-bar')).toContainElement(
      screen.getByRole('button', { name: 'Search' }),
    )
  })

  it('shows an error inside the embedded viewer when the supplied file cannot be read', async () => {
    render(<OpencellViewer file={new File(['not a workbook'], 'notes.csv', { type: 'text/csv' })} />)

    expect(await screen.findByText('This file cannot be read')).toBeInTheDocument()
    expect(screen.queryAllByTestId('cell')).toHaveLength(0)
  })

  it('refuses an oversized file before reading its bytes', async () => {
    const file = new File(['x'], 'huge.xlsx')
    Object.defineProperty(file, 'size', { value: LIMITS.fileBytes + 1 })
    const arrayBuffer = vi.fn(() => Promise.reject(new Error('must not read')))
    Object.defineProperty(file, 'arrayBuffer', { value: arrayBuffer })

    render(<OpencellViewer file={file} />)

    expect(await screen.findByText(/file size limit/)).toBeInTheDocument()
    expect(arrayBuffer).not.toHaveBeenCalled()
    expect(screen.queryAllByTestId('cell')).toHaveLength(0)
  })

  it('shows that the supplied file is opening while it is read', async () => {
    const { file, release } = slowFile()
    render(<OpencellViewer file={file} />)

    expect(await screen.findByTestId('opening')).toHaveTextContent(/Opening slow\.xlsx/)
    release()

    expect(await cellText('slow value')).toBeInTheDocument()
    expect(screen.queryByTestId('opening')).not.toBeInTheDocument()
  })

  it('opens the newer file when the host supplies another before the first is read', async () => {
    const first = slowFile('first.xlsx')
    const second = workbookFile(
      [{ name: 'Second', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>second value</t></is></c></row>' }],
      'second.xlsx',
    )

    const { rerender } = render(<OpencellViewer file={first.file} />)
    expect(await screen.findByTestId('opening')).toHaveTextContent(/Opening first\.xlsx/)

    rerender(<OpencellViewer file={second} />)
    expect(await cellText('second value')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Second' })).toBeInTheDocument()

    first.release()
    await waitFor(() => expect(screen.queryByTestId('opening')).not.toBeInTheDocument())
    expect(screen.queryByText('slow value', { selector: '[data-testid="cell"] span' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Second' })).toBeInTheDocument()
  })

  it('shows the empty state when the host supplies no file', () => {
    render(<OpencellViewer file={null} />)

    expect(screen.getByText('No workbook open.')).toBeInTheDocument()
    expect(screen.queryAllByTestId('cell')).toHaveLength(0)
    expect(screen.queryByTestId('bottom-bar')).not.toBeInTheDocument()
  })

  it('shows the empty state when the host removes the file', async () => {
    const file = workbookFile([
      { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>present</t></is></c></row>' },
    ])
    const { rerender } = render(<OpencellViewer file={file} />)
    expect(await cellText('present')).toBeInTheDocument()

    rerender(<OpencellViewer file={null} />)

    expect(screen.getByText('No workbook open.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryAllByTestId('cell')).toHaveLength(0))
    expect(screen.queryByTestId('bottom-bar')).not.toBeInTheDocument()
  })

  it('aborts a read that is in flight when the viewer unmounts', async () => {
    const abort = vi.spyOn(AbortController.prototype, 'abort')
    const { file, release } = slowFile()
    const { unmount } = render(<OpencellViewer file={file} />)
    expect(await screen.findByTestId('opening')).toBeInTheDocument()

    unmount()

    expect(abort).toHaveBeenCalled()
    abort.mockRestore()
    release()
  })

  it('resets edits and zoom when the host supplies another file', async () => {
    const first = workbookFile(
      [
        {
          name: 'First',
          rows:
            '<row r="1"><c r="A1" t="inlineStr"><is><t>one</t></is></c></row>' +
            '<row r="2"><c r="B2" t="inlineStr"><is><t>other</t></is></c></row>',
        },
      ],
      'first.xlsx',
    )
    const second = workbookFile(
      [{ name: 'Second', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>two</t></is></c></row>' }],
      'second.xlsx',
      {
        parts: {
          'xl/worksheets/sheet1.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetViews><sheetView workbookViewId="0" zoomScale="120"/></sheetViews>' +
            '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>two</t></is></c></row></sheetData></worksheet>',
        },
      },
    )

    const { rerender } = render(<OpencellViewer file={first} />)
    expect(await cellText('one')).toBeInTheDocument()

    editFirstCell('edited')
    expect(await cellText('edited')).toBeInTheDocument()
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A2')
    fireEvent.click(screen.getByTestId('zoom-in'))
    expect(screen.getByTestId('zoom-level')).toHaveTextContent('110%')

    rerender(<OpencellViewer file={second} />)
    expect(await cellText('two')).toBeInTheDocument()
    expect(screen.queryByText('edited', { selector: '[data-testid="cell"] span' })).not.toBeInTheDocument()
    expect(screen.getByTestId('zoom-level')).toHaveTextContent('120%')
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')
  })

  it('draws no open or save controls in the embedded viewer', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>value</t></is></c></row>' },
        ])}
      />,
    )

    expect(await cellText('value')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /open workbook/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save a copy/i })).not.toBeInTheDocument()
    expect(document.querySelector('input[type="file"]')).toBeNull()
  })

  it('keeps a cell edit in memory without a save control', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>before</t></is></c></row>' },
        ])}
      />,
    )

    expect(await cellText('before')).toBeInTheDocument()
    editFirstCell('after')

    expect(await cellText('after')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument()
  })

  it('draws the viewer and its charts without a surrounding theme provider', async () => {
    const { container } = render(<OpencellViewer file={chartWorkbookFile()} />)

    expect(await screen.findByTestId('chart')).toBeInTheDocument()
    expect(container.querySelector('.recharts-surface')).not.toBeNull()
    expect(firstCell()).not.toBeNull()
  })
})
