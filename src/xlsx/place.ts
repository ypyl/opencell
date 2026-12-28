import type { SheetChart, SheetImage, SheetShape } from '../model/types'
import type { ChartAnchor } from './charts'
import { EMU_PER_PIXEL } from './images'
import type { ImageAnchor } from './images'
import { presetPath } from './preset-geometry'
import type { ShapeAnchor } from './shapes'

const DEFAULT_COLUMN_PX = 96
const DEFAULT_ROW_PX = 24

/** Anchors in EMU become pixels, through the same sizes the cells use. */
export function placeImages(
  anchors: ImageAnchor[],
  columnWidths: number[],
  rowHeights: number[],
): SheetImage[] {
  const xOf = (column: number) => {
    let x = 0
    for (let index = 1; index < column; index += 1) x += columnWidths[index] ?? DEFAULT_COLUMN_PX
    return x
  }
  const yOf = (row: number) => {
    let y = 0
    for (let index = 1; index < row; index += 1) y += rowHeights[index] ?? DEFAULT_ROW_PX
    return y
  }

  return anchors.map((anchor) => {
    // The anchor names a zero-based column and row; the model is one-based.
    const column = anchor.fromColumn + 1
    const row = anchor.fromRow + 1
    const x = xOf(column) + anchor.fromColumnOffset / EMU_PER_PIXEL
    const y = yOf(row) + anchor.fromRowOffset / EMU_PER_PIXEL
    const right = xOf(anchor.toColumn + 1) + anchor.toColumnOffset / EMU_PER_PIXEL
    const bottom = yOf(anchor.toRow + 1) + anchor.toRowOffset / EMU_PER_PIXEL

    return {
      fromRow: row,
      fromColumn: column,
      x,
      y,
      width: Math.max(0, right - x),
      height: Math.max(0, bottom - y),
      src: anchor.src,
      crop: anchor.crop,
      order: anchor.order,
    }
  })
}

export function placeCharts(
  anchors: ChartAnchor[],
  columnWidths: number[],
  rowHeights: number[],
): SheetChart[] {
  return anchors.map((anchor) => {
    const box = place(anchor, columnWidths, rowHeights)
    return {
      fromRow: box.row,
      fromColumn: box.column,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      kind: anchor.kind,
      series: anchor.series,
      ...(anchor.xValues ? { xValues: anchor.xValues } : {}),
      names: anchor.names,
      categories: anchor.categories,
      palette: anchor.palette,
      colors: anchor.colors,
      ...(anchor.title ? { title: anchor.title } : {}),
      ...(anchor.extraPlots ? { extraPlots: anchor.extraPlots } : {}),
    }
  })
}

export function placeShapes(
  anchors: ShapeAnchor[],
  columnWidths: number[],
  rowHeights: number[],
): SheetShape[] {
  return anchors.map((anchor) => {
    const box = anchor.box
      ? locateBox(anchor.box, columnWidths, rowHeights)
      : place(anchor, columnWidths, rowHeights)
    const path = anchor.preset
      ? presetPath(anchor.preset.name, box.width, box.height, anchor.preset.adjustments)
      : null
    return {
      fromRow: box.row,
      fromColumn: box.column,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      order: anchor.order,
      kind: path ? 'path' : anchor.kind,
      ...(path ? { path } : {}),
      round: anchor.round * Math.min(box.width, box.height),
      fill: anchor.fill,
      ...(anchor.fillPattern ? { fillPattern: anchor.fillPattern } : {}),
      gradient: anchor.gradient,
      line: anchor.line,
      head: anchor.head,
      tail: anchor.tail,
      flipH: anchor.flipH,
      flipV: anchor.flipV,
      rotation: anchor.rotation,
      text: anchor.text,
      pointer: anchor.pointer
        ? {
            ax: anchor.pointer.ax * box.width,
            ay: anchor.pointer.ay * box.height,
            bx: anchor.pointer.bx * box.width,
            by: anchor.pointer.by * box.height,
            tipX: anchor.pointer.tipX * box.width,
            tipY: anchor.pointer.tipY * box.height,
          }
        : null,
    }
  })
}

type Box = { row: number; column: number; x: number; y: number; width: number; height: number }

/** Turn an absolute EMU box into pixels and the row/column that contains its top-left. */
function locateBox(
  absolute: { x: number; y: number; width: number; height: number },
  columnWidths: number[],
  rowHeights: number[],
): Box {
  const x = absolute.x / EMU_PER_PIXEL
  const y = absolute.y / EMU_PER_PIXEL
  let column = 1
  let left = 0
  while (column < columnWidths.length && x >= left + (columnWidths[column] ?? DEFAULT_COLUMN_PX)) {
    left += columnWidths[column] ?? DEFAULT_COLUMN_PX
    column += 1
  }
  let row = 1
  let top = 0
  while (row < rowHeights.length && y >= top + (rowHeights[row] ?? DEFAULT_ROW_PX)) {
    top += rowHeights[row] ?? DEFAULT_ROW_PX
    row += 1
  }
  return { row, column, x, y, width: absolute.width / EMU_PER_PIXEL, height: absolute.height / EMU_PER_PIXEL }
}

function place(
  anchor: {
    fromRow: number
    fromColumn: number
    fromRowOffset: number
    fromColumnOffset: number
    toRow: number
    toColumn: number
    toRowOffset: number
    toColumnOffset: number
  },
  columnWidths: number[],
  rowHeights: number[],
): Box {
  const xOf = (column: number) => {
    let x = 0
    for (let index = 1; index < column; index += 1) x += columnWidths[index] ?? DEFAULT_COLUMN_PX
    return x
  }
  const yOf = (row: number) => {
    let y = 0
    for (let index = 1; index < row; index += 1) y += rowHeights[index] ?? DEFAULT_ROW_PX
    return y
  }

  const column = anchor.fromColumn + 1
  const row = anchor.fromRow + 1
  const x = xOf(column) + anchor.fromColumnOffset / EMU_PER_PIXEL
  const y = yOf(row) + anchor.fromRowOffset / EMU_PER_PIXEL
  const right = xOf(anchor.toColumn + 1) + anchor.toColumnOffset / EMU_PER_PIXEL
  const bottom = yOf(anchor.toRow + 1) + anchor.toRowOffset / EMU_PER_PIXEL

  return {
    row,
    column,
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y),
  }
}
