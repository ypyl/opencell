import { describe, expect, it } from 'vitest'
import { cellKey, type Cell } from '../model/types'
import { findMatches } from './search'

const text = (display: string, formula = false): Cell => ({
  type: 'text',
  value: display,
  display,
  style: 0,
  ...(formula ? { formula: true } : {}),
})

function sheet(
  name: string,
  cells: [number, number, Cell][],
  hiddenRows: number[] = [],
  hiddenColumns: number[] = [],
) {
  return {
    name,
    cells: new Map(cells.map(([row, column, cell]) => [cellKey(row, column), cell])),
    hiddenRows,
    hiddenColumns,
    rowCount: 10,
    columnCount: 10,
  }
}

describe('finding cells in a workbook', () => {
  it('returns matches in sheet, row and column order regardless of insertion order', () => {
    const matches = findMatches(
      [
        sheet('First', [
          [2, 2, text('needle')],
          [1, 2, text('needle')],
          [1, 1, text('needle')],
        ]),
        sheet('Second', [[1, 1, text('needle')]]),
      ],
      {},
      'needle',
    )

    expect(matches).toEqual([
      { sheet: 'First', row: 1, column: 1 },
      { sheet: 'First', row: 1, column: 2 },
      { sheet: 'First', row: 2, column: 2 },
      { sheet: 'Second', row: 1, column: 1 },
    ])
  })

  it('ignores case, searches formatted display text and finds formula results', () => {
    const matches = findMatches(
      [sheet('S', [[1, 1, text('Hello')], [2, 1, text('12.50 kg')], [3, 1, text('total', true)]])],
      {},
      'HELLO',
    )
    expect(matches).toEqual([{ sheet: 'S', row: 1, column: 1 }])
    expect(findMatches([sheet('S', [[2, 1, text('12.50 kg')]])], {}, 'kg')).toEqual([
      { sheet: 'S', row: 2, column: 1 },
    ])
    expect(findMatches([sheet('S', [[3, 1, text('total', true)]])], {}, 'total')).toEqual([
      { sheet: 'S', row: 3, column: 1 },
    ])
  })

  it('uses edits for cells that were stored empty and for cells that were cleared', () => {
    const stored = sheet('S', [[1, 1, text('old')], [1, 2, text('kept')]])
    const edits = { S: { [cellKey(1, 1)]: 'new text', [cellKey(2, 1)]: 'new row' } }

    expect(findMatches([stored], edits, 'new')).toEqual([
      { sheet: 'S', row: 1, column: 1 },
      { sheet: 'S', row: 2, column: 1 },
    ])
    expect(findMatches([stored], edits, 'old')).toEqual([])
  })

  it('leaves hidden rows and hidden columns out', () => {
    const matches = findMatches(
      [
        sheet(
          'S',
          [
            [1, 1, text('needle')],
            [2, 1, text('needle')],
            [1, 2, text('needle')],
          ],
          [2],
          [2],
        ),
      ],
      {},
      'needle',
    )

    expect(matches).toEqual([{ sheet: 'S', row: 1, column: 1 }])
  })

  it('returns nothing for an empty query', () => {
    expect(findMatches([sheet('S', [[1, 1, text('needle')]])], {}, '')).toEqual([])
  })
})
