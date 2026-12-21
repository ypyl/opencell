import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Cell, type Sheet } from '../model/types'
import { Grid } from './Grid'

const styles = [DEFAULT_STYLE]

function sheetWith(cells: [number, number, string, boolean?][]): Sheet {
  const rows = 40
  const columns = 40

  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: rows,
    columnCount: columns,
    columnWidths: new Array<number>(columns + 1).fill(96),
    rowHeights: new Array<number>(rows + 1).fill(24),
    merges: [],
    frozen: { rows: 0, columns: 0 },    hiddenRows: [],    hiddenColumns: [],
    images: [],
    conditional: [],
    charts: [],
     shapes: [],
     skippedShapes: 0,
     painted: new Map(),
      tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: new Map(
      cells.map(([row, column, display, formula]) => [
        cellKey(row, column),
        { type: 'text', value: display, display, style: 0, formula } as Cell,
      ]),
    ),
  }
}

function Harness({ sheet, onRefuse }: { sheet: Sheet; onRefuse?: (reason: string) => void }) {
  const [edits, setEdits] = useState(new Map<string, string>())

  return (
    <Grid
      sheet={sheet}
      styles={styles}
      assumedViewport={{ width: 400, height: 200 }}
      edits={edits}
      onEdit={(cell, value) =>
        setEdits((previous) => new Map(previous).set(cellKey(cell.row, cell.column), value))
      }
      onRefuse={onRefuse}
    />
  )
}

const at = (row: number, column: number) =>
  document.querySelector(`[data-testid="cell"][data-row="${row}"][data-column="${column}"]`)

const selection = () => screen.getByTestId('selection')

describe('selecting a cell', () => {
  it('shows which cell is selected', () => {
    render(<Harness sheet={sheetWith([[1, 1, 'first']])} />)

    fireEvent.mouseDown(at(2, 3)!)

    expect(selection().style.left).toBe(`${56 + 2 * 96}px`)
    expect(selection().style.top).toBe(`${24 + 24}px`)
  })

  it('moves the selection with the arrow keys', () => {
    render(<Harness sheet={sheetWith([])} />)
    const viewport = screen.getByTestId('viewport')

    fireEvent.keyDown(viewport, { key: 'ArrowRight' })
    fireEvent.keyDown(viewport, { key: 'ArrowDown' })

    expect(selection().style.left).toBe(`${56 + 96}px`)
    expect(selection().style.top).toBe(`${24 + 24}px`)
  })

  it('scrolls the selected cell into view', () => {
    render(<Harness sheet={sheetWith([])} />)
    const viewport = screen.getByTestId('viewport')

    for (let step = 0; step < 10; step += 1) {
      fireEvent.keyDown(viewport, { key: 'ArrowRight' })
    }

    expect(viewport.scrollLeft).toBeGreaterThan(0)
  })
})

describe('editing a cell', () => {
  it('replaces a cell value when the user types and presses Enter', () => {
    render(<Harness sheet={sheetWith([[1, 1, 'first']])} />)

    fireEvent.mouseDown(at(1, 1)!)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'h' })

    const editor = screen.getByTestId('editor')
    fireEvent.change(editor, { target: { value: 'hello' } })
    fireEvent.keyDown(editor, { key: 'Enter' })

    expect(screen.queryByTestId('editor')).toBeNull()
    expect(screen.getByText('hello')).toBeInTheDocument()
    expect(selection().style.top).toBe(`${24 + 24}px`)
  })

  it('moves to the next cell when the user presses Tab', () => {
    render(<Harness sheet={sheetWith([])} />)

    fireEvent.mouseDown(at(1, 1)!)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'x' })

    const editor = screen.getByTestId('editor')
    fireEvent.keyDown(editor, { key: 'Tab' })

    expect(screen.getByText('x')).toBeInTheDocument()
    expect(selection().style.left).toBe(`${56 + 96}px`)
  })

  it('keeps the old value when the user presses Escape', () => {
    render(<Harness sheet={sheetWith([[1, 1, 'first']])} />)

    fireEvent.mouseDown(at(1, 1)!)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'z' })

    const editor = screen.getByTestId('editor')
    fireEvent.change(editor, { target: { value: 'zzz' } })
    fireEvent.keyDown(editor, { key: 'Escape' })

    expect(screen.queryByTestId('editor')).toBeNull()
    expect(screen.getByText('first')).toBeInTheDocument()
  })

  it('refuses to edit a cell that holds a formula', () => {
    const onRefuse = vi.fn()
    render(<Harness sheet={sheetWith([[1, 1, '3', true]])} onRefuse={onRefuse} />)

    fireEvent.mouseDown(at(1, 1)!)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'x' })

    expect(screen.queryByTestId('editor')).toBeNull()
    expect(onRefuse).toHaveBeenCalledWith(expect.stringMatching(/formula/))
    expect(at(1, 1)?.textContent).toBe('3')
  })
})
