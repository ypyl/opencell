import type { FillPattern, PatternBitmap, PatternKind } from '../model/style'

export type TileShape =
  | { type: 'rect'; x: number; y: number; width: number; height: number }
  | { type: 'path'; d: string; width: number }

export type PatternTileData = { width: number; height: number; shapes: TileShape[] }

const rect = (x: number, y: number, width: number, height: number): TileShape => ({
  type: 'rect',
  x,
  y,
  width,
  height,
})

const path = (d: string, width: number): TileShape => ({ type: 'path', d, width })

function tileFor(kind: PatternKind): PatternTileData {
  switch (kind) {
    case 'lightHorizontal':
      return { width: 8, height: 8, shapes: [rect(0, 3, 8, 1)] }
    case 'darkHorizontal':
      return { width: 8, height: 8, shapes: [rect(0, 2, 8, 4)] }
    case 'lightVertical':
      return { width: 8, height: 8, shapes: [rect(3, 0, 1, 8)] }
    case 'darkVertical':
      return { width: 8, height: 8, shapes: [rect(2, 0, 4, 8)] }
    case 'lightDown':
      return { width: 8, height: 8, shapes: [path('M0 0 L8 8', 1)] }
    case 'darkDown':
      return { width: 8, height: 8, shapes: [path('M0 0 L8 8', 3)] }
    case 'lightUp':
      return { width: 8, height: 8, shapes: [path('M8 0 L0 8', 1)] }
    case 'darkUp':
      return { width: 8, height: 8, shapes: [path('M8 0 L0 8', 3)] }
    case 'lightGrid':
      return { width: 8, height: 8, shapes: [rect(0, 3, 8, 1), rect(3, 0, 1, 8)] }
    case 'darkGrid':
      return { width: 8, height: 8, shapes: [rect(0, 2, 8, 4), rect(2, 0, 4, 8)] }
    case 'lightTrellis':
      return { width: 8, height: 8, shapes: [path('M0 0 L8 8', 1), path('M8 0 L0 8', 1)] }
    case 'darkTrellis':
      return { width: 8, height: 8, shapes: [path('M0 0 L8 8', 2), path('M8 0 L0 8', 2)] }
    case 'gray0625':
      return { width: 8, height: 8, shapes: [rect(0, 0, 2, 2)] }
    case 'gray125':
      return { width: 8, height: 8, shapes: [rect(0, 0, 2, 2), rect(4, 4, 2, 2)] }
    case 'lightGray':
      return { width: 4, height: 4, shapes: [rect(0, 0, 2, 2)] }
    case 'mediumGray':
      return { width: 4, height: 4, shapes: [rect(0, 0, 2, 2), rect(2, 2, 2, 2)] }
    case 'darkGray':
      return { width: 4, height: 4, shapes: [rect(0, 0, 2, 2), rect(2, 0, 2, 2), rect(0, 2, 2, 2)] }
    default:
      return { width: 8, height: 8, shapes: [rect(0, 3, 8, 1)] }
  }
}

function bitmapTile(bitmap: PatternBitmap): PatternTileData {
  const shapes: TileShape[] = []
  const height = Math.min(bitmap.height, bitmap.rows.length)
  for (let y = 0; y < height; y += 1) {
    const row = bitmap.rows[y] ?? ''
    let start = -1
    for (let x = 0; x <= bitmap.width; x += 1) {
      const on = x < bitmap.width && row[x] === '1'
      if (on && start < 0) start = x
      else if (!on && start >= 0) {
        shapes.push(rect(start, y, x - start, 1))
        start = -1
      }
    }
  }
  return { width: Math.max(1, bitmap.width), height: Math.max(1, bitmap.height), shapes }
}

export function patternTile(pattern: FillPattern): PatternTileData {
  return pattern.bitmap ? bitmapTile(pattern.bitmap) : tileFor(pattern.kind)
}

function attr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/** A CSS `background-image` value that repeats the pattern tile over its background. */
export function patternSvgUrl(pattern: FillPattern): string {
  const tile = patternTile(pattern)
  const background = attr(pattern.background ?? 'transparent')
  const foreground = attr(pattern.foreground)
  const shapes = tile.shapes
    .map((shape) =>
      shape.type === 'rect'
        ? `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" fill="${foreground}"/>`
        : `<path d="${shape.d}" fill="none" stroke="${foreground}" stroke-width="${shape.width}"/>`,
    )
    .join('')
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tile.width}" height="${tile.height}" viewBox="0 0 ${tile.width} ${tile.height}">` +
    `<rect width="${tile.width}" height="${tile.height}" fill="${background}"/>${shapes}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
