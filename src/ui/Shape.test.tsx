import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet, type SheetImage, type SheetShape } from '../model/types'
import {
  buildEmf,
  createBrushIndirect,
  emfColor,
  rectangle,
  selectObject,
} from '../test/emf-builder'
import { emfToSvgDataUrl } from '../xlsx/emf'
import { Grid } from './Grid'

const sheetWith = (shapes: SheetShape[], images: SheetImage[] = []): Sheet => ({
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 10,
  columnCount: 6,
  columnWidths: new Array<number>(7).fill(96),
  rowHeights: new Array<number>(11).fill(24),
  merges: [],
  frozen: { rows: 0, columns: 0 },
  hiddenRows: [],
  hiddenColumns: [],
  images,
  conditional: [],
  charts: [],
  shapes,
  skippedShapes: 0,
  painted: new Map(),
   tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
  cells: new Map([
    [cellKey(1, 1), { type: 'text' as const, value: 'under', display: 'under', style: 0 }],
  ]),
})

const shape = (over: Partial<SheetShape> = {}): SheetShape => ({
  fromRow: 1,
  fromColumn: 1,
  x: 0,
  y: 0,
  width: 192,
  height: 48,
  kind: 'rectangle',
  round: 0,
  fill: 'rgb(51, 102, 255)',
  gradient: null,
  line: { color: 'rgb(0, 0, 0)', width: 2 },
  head: false,
  tail: false,
  flipH: false,
  flipV: false,
  rotation: 0,
  text: null,
  pointer: null,
  ...over,
})

const drawn = () =>
  render(<Grid sheet={sheetWith([shape()])} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />)

describe('a shape on the sheet', () => {
  it('draws a shape above the cells it covers', () => {
    drawn()

    const shapeElement = document.querySelector('[data-testid="shape"]') as HTMLElement
    const cell = document.querySelector('[data-testid="cell"]') as HTMLElement

    expect(shapeElement).not.toBeNull()
    expect(shapeElement.compareDocumentPosition(cell) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(shapeElement.style.pointerEvents).toBe('none')
  })

  it('draws a shape at the size of the rows and columns it spans', () => {
    drawn()

    const element = document.querySelector('[data-testid="shape"]') as HTMLElement
    expect(element.getAttribute('width')).toBe('192')
    expect(element.getAttribute('height')).toBe('48')
  })

  it('draws a filled shape with the fill the file gives it', () => {
    drawn()

    const rect = document.querySelector('[data-testid="shape"] rect') as SVGRectElement
    expect(rect.getAttribute('fill')).toBe('rgb(51, 102, 255)')
  })

  it('draws the text a shape carries', () => {
    render(
      <Grid
        sheet={sheetWith([
          shape({
            fill: null,
            text: {
              value: 'Panel',
              size: 12,
              bold: true,
              italic: false,
              color: 'rgb(128, 100, 162)',
              align: 'left',
              wrap: false,
            },
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const text = document.querySelector('[data-testid="shape-text"]') as SVGTextElement
    expect(text.textContent).toBe('Panel')
    expect(text.getAttribute('fill')).toBe('rgb(128, 100, 162)')
  })

  it('rotates the text a shape carries with the shape', () => {
    render(
      <Grid
        sheet={sheetWith([
          shape({
            rotation: 44,
            text: {
              value: 'jobbra 44',
              size: 11,
              bold: false,
              italic: false,
              color: 'rgb(255, 255, 255)',
              align: 'left',
              wrap: true,
            },
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const text = document.querySelector('[data-testid="shape-text"]') as SVGElement
    const group = text.closest('g') as SVGGElement
    expect(group.getAttribute('transform')).toContain('rotate(44')
  })

  it("draws a shape's paragraphs with their own alignment and colour", () => {
    render(
      <Grid
        sheet={sheetWith([
          shape({
            fill: 'rgb(255, 255, 255)',
            text: {
              value: 'Line 1\nLine 2\nLine 3',
              size: 11,
              bold: false,
              italic: false,
              color: 'rgb(255, 0, 0)',
              align: 'left',
              wrap: true,
              paragraphs: [
                { align: 'left', runs: [{ value: 'Line 1', size: 11, bold: false, italic: false, color: 'rgb(255, 0, 0)' }] },
                { align: 'center', runs: [{ value: 'Line 2', size: 11, bold: false, italic: false, color: 'rgb(0, 255, 0)' }] },
                { align: 'right', runs: [{ value: 'Line 3', size: 11, bold: false, italic: false, color: 'rgb(0, 0, 255)' }] },
              ],
            },
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const paragraphs = [...document.querySelectorAll('[data-testid="shape-paragraph"]')] as HTMLElement[]
    expect(paragraphs).toHaveLength(3)
    expect(paragraphs.map((paragraph) => paragraph.style.textAlign)).toEqual(['left', 'center', 'right'])
    const runs = [...document.querySelectorAll('[data-testid="shape-run"]')] as HTMLElement[]
    expect(runs.map((run) => run.style.color)).toEqual(['rgb(255, 0, 0)', 'rgb(0, 255, 0)', 'rgb(0, 0, 255)'])
  })

  it('moves a shape with the cells it is anchored to', () => {
    drawn()

    const pane = document.querySelector('[data-testid="viewport"]') as HTMLElement
    const shapeElement = document.querySelector('[data-testid="shape"]') as HTMLElement
    const before = shapeElement.style.left

    pane.scrollLeft = 100
    fireEvent.scroll(pane)

    expect(shapeElement.style.left).not.toBe(before)
    expect(parseInt(shapeElement.style.left, 10)).toBe(parseInt(before, 10) - 100)
  })

  it('draws the two-segment pointer of a callout under its box', () => {
    render(
      <Grid
        sheet={sheetWith([
          shape({
            fill: 'rgb(255, 255, 255)',
            pointer: { ax: 100, ay: 48, bx: 40, by: 48, tipX: 300, tipY: -10 },
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const pointer = document.querySelector('[data-testid="shape-pointer"]') as SVGPolylineElement
    const box = document.querySelector('[data-testid="shape"] rect') as SVGRectElement

    expect(pointer.tagName.toLowerCase()).toBe('polyline')
    expect(pointer.getAttribute('points')).toBe('100,48 40,48 300,-10')
    expect(pointer.getAttribute('fill')).toBe('none')
    expect(pointer.getAttribute('stroke')).toBe('rgb(0, 0, 0)')
    expect(pointer.getAttribute('stroke-width')).toBe('2')
    expect(pointer.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('draws a picture above an earlier shape', () => {
    const picture: SheetImage = {
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 192,
      height: 48,
      src: 'data:image/png;base64,AAAA',
      crop: null,
      order: 1,
    }
    render(
      <Grid
        sheet={sheetWith([shape({ order: 0 })], [picture])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const shapeElement = document.querySelector('[data-testid="shape"]') as HTMLElement
    const imageElement = document.querySelector('[data-testid="image"]') as HTMLElement
    expect(shapeElement.style.zIndex).toBe(imageElement.style.zIndex)
    expect(shapeElement.compareDocumentPosition(imageElement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('draws an EMF picture at its anchor position and size', () => {
    const src = emfToSvgDataUrl(
      buildEmf({ left: 0, top: 0, right: 100, bottom: 100 }, [
        createBrushIndirect(1, emfColor(0, 128, 0)),
        selectObject(1),
        rectangle(10, 10, 90, 90),
      ]),
    )!
    const picture: SheetImage = {
      fromRow: 2,
      fromColumn: 2,
      x: 100,
      y: 40,
      width: 192,
      height: 48,
      src,
      crop: null,
      order: 1,
    }
    render(
      <Grid
        sheet={sheetWith([], [picture])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const image = document.querySelector('[data-testid="image"]') as HTMLElement
    const decoded = atob(src.slice('data:image/svg+xml;base64,'.length))
    expect(image.getAttribute('src')).toBe(src)
    expect(decoded).toContain('fill="#008000"')
    expect(image.style.left).toBe('156px')
    expect(image.style.top).toBe('64px')
    expect(image.style.width).toBe('192px')
    expect(image.style.height).toBe('48px')
  })

  it('draws a shape above an earlier picture', () => {
    const picture: SheetImage = {
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 192,
      height: 48,
      src: 'data:image/png;base64,AAAA',
      crop: null,
      order: 0,
    }
    render(
      <Grid
        sheet={sheetWith([shape({ order: 1 })], [picture])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const shapeElement = document.querySelector('[data-testid="shape"]') as HTMLElement
    const imageElement = document.querySelector('[data-testid="image"]') as HTMLElement
    expect(shapeElement.style.zIndex).toBe(imageElement.style.zIndex)
    expect(imageElement.compareDocumentPosition(shapeElement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('draws a path shape from its commands', () => {
    render(
      <Grid
        sheet={sheetWith([
          shape({
            kind: 'path',
            fill: null,
            line: { color: 'rgb(56, 93, 138)', width: 2 },
            path: [
              { type: 'move', x: 0, y: 0 },
              { type: 'curve', x1: 20, y1: 0, x2: 40, y2: 20, x: 0, y: 24 },
            ],
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const path = document.querySelector('[data-testid="shape"] path') as SVGPathElement
    expect(path.getAttribute('d')).toBe('M 0 0 C 20 0 40 20 0 24')
    expect(path.getAttribute('stroke')).toBe('rgb(56, 93, 138)')
    expect(path.getAttribute('fill')).toBe('none')
  })

  it('draws a vertical line, which has no width', () => {
    render(
      <Grid
        sheet={sheetWith([shape({ kind: 'line', width: 0, height: 170, fill: null })])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(document.querySelector('[data-testid="shape"] line')).not.toBeNull()
  })
})
