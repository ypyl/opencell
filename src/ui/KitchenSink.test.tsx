import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { buildKitchenSink } from '../test/kitchen-sink'
import { Grid } from './Grid'

/**
 * One workbook with every feature at once, rendered and compared. A change that breaks
 * two features in combination, which is how the real bugs arrived, fails here.
 */
describe('a workbook with everything in it', () => {
  it('renders the same way every time', async () => {
    const workbook = await readWorkbook(buildKitchenSink())
    const sheet = workbook.sheets[0]

    render(
      <MantineProvider>
        <Grid
          sheet={sheet}
          styles={workbook.styles}
          assumedViewport={{ width: 900, height: 500 }}
        />
      </MantineProvider>,
    )

    // Only the cells that hold something, so the snapshot stays readable and a change
    // to the sheet's extent does not rewrite it.
    const cells = [...document.querySelectorAll('[data-testid="cell"]')]
      .filter((cell) => (cell.textContent ?? '') !== '')
      .map((cell) => {
        const element = cell as HTMLElement
        const style = element.style
        const drawn = [
          element.dataset.row,
          element.dataset.column,
          element.textContent,
          style.fontWeight,
          style.background,
          style.color,
          style.fontFamily,
          style.overflow,
        ].join('|')
        return drawn
      })
      .sort()

    expect({
      cells,
      links: screen.queryAllByTestId('link').length,
      images: screen.queryAllByTestId('image').length,
      charts: screen.queryAllByTestId('chart').length,
      bars: document.querySelectorAll('.recharts-bar-rectangle').length,
      merges: screen.queryAllByTestId('merge').length,
      shapes: screen
        .queryAllByTestId('shape')
        .map((element) => element.getAttribute('data-kind'))
        .sort(),
      shapeTexts: screen
        .queryAllByTestId('shape-text')
        .map((element) => element.textContent)
        .sort(),
      skippedShapes: sheet.skippedShapes,
      pointers: screen.queryAllByTestId('shape-pointer').length,
      frozen: sheet.frozen,
      hiddenRows: sheet.hiddenRows,
      hiddenColumns: sheet.hiddenColumns,
      rules: sheet.conditional.length,
    }).toMatchSnapshot()
  })
})
