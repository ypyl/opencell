import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook, type SheetSpec, type WorkbookOptions } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

function workbookFile(sheets: SheetSpec[], name = 'book.xlsx', options: WorkbookOptions = {}) {
  return new File([buildWorkbook(sheets, options) as BlobPart], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

const textCell = (ref: string, text: string) =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`

const rowsOf = (rows: Record<number, string>) =>
  Object.entries(rows)
    .map(([row, cells]) => `<row r="${row}">${cells}</row>`)
    .join('')

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null

const highlighted = (row: number, column: number) =>
  cell(row, column)?.getAttribute('data-highlighted') === 'true'

const highlightedCount = () => document.querySelectorAll('[data-highlighted="true"]').length

describe('highlighting host cell ranges', () => {
  it('highlights the cells of a sheet-qualified range', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Sheet1',
            rows: rowsOf({ 1: textCell('A1', 'v1'), 2: textCell('A2', 'v2') }),
          },
        ])}
        highlights={['Sheet1!A1:A2']}
      />,
    )

    await screen.findByText('v1', { selector: '[data-testid="cell"] span' })
    expect(highlighted(1, 1)).toBe(true)
    expect(highlighted(2, 1)).toBe(true)
    expect(highlighted(3, 1)).toBe(false)
  })

  it('highlights ranges on different sheets on their own sheets', async () => {
    const rows = rowsOf({ 1: textCell('A1', 'a'), 2: textCell('B2', 'b') })
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows },
          { name: 'Second', rows },
        ])}
        highlights={['First!A1', 'Second!B2']}
      />,
    )

    await waitFor(() => expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true'))
    await waitFor(() => expect(highlighted(1, 1)).toBe(true))
    expect(highlighted(2, 2)).toBe(false)

    fireEvent.click(screen.getByRole('tab', { name: 'Second' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'))
    await waitFor(() => expect(highlighted(2, 2)).toBe(true))
    expect(highlighted(1, 1)).toBe(false)
  })

  it('accepts a quoted sheet name with a space', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'My Sheet',
            rows: rowsOf({ 3: textCell('B3', 'b3'), 6: textCell('B6', 'b6') }),
          },
        ])}
        highlights={["'My Sheet'!B3:B6"]}
      />,
    )

    await screen.findByText('b3', { selector: '[data-testid="cell"] span' })
    expect(highlighted(3, 2)).toBe(true)
    expect(highlighted(6, 2)).toBe(true)
  })

  it('clears the highlights when the range list is empty', async () => {
    const file = workbookFile([
      { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'v1'), 2: textCell('A2', 'v2') }) },
    ])
    const { rerender } = render(<OpencellViewer file={file} highlights={['Sheet1!A1:A2']} />)
    await waitFor(() => expect(highlighted(1, 1)).toBe(true))

    rerender(<OpencellViewer file={file} highlights={[]} />)

    await waitFor(() => expect(highlightedCount()).toBe(0))
  })

  it('focuses the same range again after it was cleared', async () => {
    const file = workbookFile([
      { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'v1') + textCell('B1', 'v2') }) },
    ])
    const { rerender } = render(<OpencellViewer file={file} highlights={['Sheet1!A1']} />)
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('A1'))

    fireEvent.mouseDown(cell(1, 2)!)
    rerender(<OpencellViewer file={file} highlights={[]} />)
    await waitFor(() => expect(highlightedCount()).toBe(0))

    rerender(<OpencellViewer file={file} highlights={['Sheet1!A1']} />)
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('A1'))
    expect(highlighted(1, 1)).toBe(true)
  })

  it('focuses the same range in a newly loaded workbook', async () => {
    const first = workbookFile([
      { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'old one') + textCell('B1', 'old two') }) },
    ])
    const second = workbookFile([
      { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'new one') + textCell('B1', 'new two') }) },
    ])
    const { rerender } = render(<OpencellViewer file={first} highlights={['Sheet1!B1']} />)
    await screen.findByText('old two', { selector: '[data-testid="cell"] span' })
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('B1'))

    fireEvent.mouseDown(cell(1, 1)!)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')

    rerender(<OpencellViewer file={second} highlights={['Sheet1!B1']} />)
    expect(await screen.findByText('new two', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('B1'))
  })

  it('commits an active edit before focusing another range', async () => {
    const file = workbookFile([
      {
        name: 'Sheet1',
        rows: rowsOf({ 1: textCell('A1', 'start') + textCell('B1', 'other'), 2: textCell('B2', 'end') }),
      },
    ])
    const { rerender } = render(<OpencellViewer file={file} highlights={['Sheet1!A1']} />)
    await screen.findByText('start', { selector: '[data-testid="cell"] span' })
    fireEvent.mouseDown(cell(1, 1)!)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'x' })
    const editor = screen.getByTestId('editor')
    fireEvent.change(editor, { target: { value: 'typed' } })

    rerender(<OpencellViewer file={file} highlights={['Sheet1!B2']} />)

    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('B2'))
    expect(screen.queryByTestId('editor')).not.toBeInTheDocument()
    expect(screen.getByText('typed', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
  })

  it('highlights a merged cell that intersects a range', async () => {
    const merged = workbookFile(
      [{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'merged') }) }],
      'merged.xlsx',
      {
        parts: {
          'xl/worksheets/sheet1.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>merged</t></is></c></row></sheetData>' +
            '<mergeCells count="1"><mergeCell ref="A1:B2"/></mergeCells></worksheet>',
        },
      },
    )
    render(<OpencellViewer file={merged} highlights={['Sheet1!B2']} />)

    const merge = await screen.findByTestId('merge')
    expect(merge).toHaveAttribute('data-highlighted', 'true')
  })

  it('keeps a highlighted cell editable', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'before') }) },
        ])}
        highlights={['Sheet1!A1']}
      />,
    )

    expect(await screen.findByText('before', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    const target = cell(1, 1)
    if (!target) throw new Error('the highlighted cell is not drawn')
    fireEvent.mouseDown(target)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'h' })
    const editor = screen.getByTestId('editor')
    fireEvent.change(editor, { target: { value: 'after' } })
    fireEvent.keyDown(editor, { key: 'Enter' })

    expect(await screen.findByText('after', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(highlighted(1, 1)).toBe(true)
  })

  it('ignores a range that names no sheet', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'one'), 2: textCell('A2', 'two') }) },
        ])}
        highlights={['A1:A2']}
      />,
    )

    await screen.findByText('one', { selector: '[data-testid="cell"] span' })
    expect(highlightedCount()).toBe(0)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')
  })

  it('ignores a range that names a sheet the workbook does not show', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Visible', rows: rowsOf({ 1: textCell('A1', 'shown') }) },
          { name: 'Secret', hidden: true, rows: rowsOf({ 1: textCell('A1', 'hidden') }) },
        ])}
        highlights={['Missing!A1', 'Secret!A1']}
      />,
    )

    await screen.findByText('shown', { selector: '[data-testid="cell"] span' })
    expect(highlightedCount()).toBe(0)
    expect(screen.queryByRole('tab', { name: 'Secret' })).not.toBeInTheDocument()
  })
})

describe('focusing the first highlighted range', () => {
  it("switches to the first range's sheet and selects its top-left cell", async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows: rowsOf({ 1: textCell('A1', 'first') }) },
          {
            name: 'Second',
            rows: rowsOf({ 3: textCell('B3', 'second'), 6: textCell('C6', 'end') }),
          },
        ])}
        highlights={['Second!B3:B6']}
      />,
    )

    await screen.findByText('second', { selector: '[data-testid="cell"] span' })
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'),
    )
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B3')
  })

  it('scrolls the first highlighted range into view', async () => {
    render(
      <div style={{ width: 800, height: 600 }}>
        <OpencellViewer
          file={workbookFile([
            { name: 'Sheet1', rows: rowsOf({ 100: '<c r="T100"><v>1</v></c>' }) },
          ])}
          highlights={['Sheet1!T100']}
        />
      </div>,
    )

    const viewport = await screen.findByTestId('viewport')
    await waitFor(() => expect(viewport.scrollTop).toBeGreaterThan(0))
    expect(viewport.scrollLeft).toBeGreaterThan(0)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('T100')
  })

  it('focuses the first range again only when the range list changes', async () => {
    const file = workbookFile([
      {
        name: 'Sheet1',
        rows: rowsOf({
          1: textCell('A1', 'a1') + textCell('B1', 'b1'),
          2: textCell('A2', 'a2'),
          3: textCell('A3', 'a3'),
        }),
      },
    ])
    const { rerender } = render(<OpencellViewer file={file} highlights={['Sheet1!A1:A2']} />)
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('A1'))

    fireEvent.mouseDown(cell(1, 2)!)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B1')

    rerender(<OpencellViewer file={file} highlights={['Sheet1!A1:A2']} />)
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('B1'))

    rerender(<OpencellViewer file={file} highlights={['Sheet1!A3']} />)
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('A3'))
    expect(highlighted(3, 1)).toBe(true)
  })

  it('does not move the selection when the range list is cleared', async () => {
    const file = workbookFile([
      { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'a1') + textCell('B1', 'b1') }) },
    ])
    const { rerender } = render(<OpencellViewer file={file} highlights={['Sheet1!A1']} />)
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('A1'))

    fireEvent.mouseDown(cell(1, 2)!)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B1')

    rerender(<OpencellViewer file={file} highlights={[]} />)
    await waitFor(() => expect(highlightedCount()).toBe(0))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B1')
  })
})

describe('highlights across tabs', () => {
  it('shows highlights only on their own sheet when the user switches tabs', async () => {
    const rows = rowsOf({ 1: textCell('A1', 'a1'), 2: textCell('B2', 'b2') })
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'First', rows },
          { name: 'Second', rows },
        ])}
        highlights={['First!A1']}
      />,
    )

    await waitFor(() => expect(highlighted(1, 1)).toBe(true))
    fireEvent.mouseDown(cell(2, 2)!)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B2')

    fireEvent.click(screen.getByRole('tab', { name: 'Second' }))
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'),
    )
    expect(highlightedCount()).toBe(0)
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B2')

    fireEvent.click(screen.getByRole('tab', { name: 'First' }))
    await waitFor(() => expect(highlighted(1, 1)).toBe(true))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B2')
  })
})
