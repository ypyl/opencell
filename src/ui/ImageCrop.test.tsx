import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { type Sheet } from '../model/types'
import { Grid } from './Grid'

const sheet: Sheet = {
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 6,
  columnCount: 4,
  columnWidths: new Array<number>(5).fill(96),
  rowHeights: new Array<number>(7).fill(24),
  merges: [],
  frozen: { rows: 0, columns: 0 },
  hiddenRows: [],
  hiddenColumns: [],
  images: [
    {
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 96,
      height: 48,
      src: 'data:image/png;base64,AAAA',
      crop: { left: 0.25, top: 0, right: 0.25, bottom: 0 },
    },
  ],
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
  cells: new Map(),
}

describe('a cropped picture', () => {
  it('shows only its kept half scaled behind a frame of the anchor size', () => {
    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const frame = document.querySelector('[data-testid="image"]') as HTMLElement
    const source = document.querySelector('[data-testid="image-source"]') as HTMLElement

    expect(frame.style.width).toBe('96px')
    expect(frame.style.overflow).toBe('hidden')
    // Half the source is kept, so the image is twice the frame and shifted a quarter.
    expect(source.style.width).toBe('192px')
    expect(source.style.left).toBe('-48px')
  })
})
