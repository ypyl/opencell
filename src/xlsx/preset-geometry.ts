import type { ShapePathCommand } from '../model/types'

/** The DrawingML preset names resolved to vector paths by this reader. */
export const PATH_PRESETS = new Set([
  'leftArrow',
  'rightArrow',
  'upArrow',
  'downArrow',
  'leftRightArrow',
  'upDownArrow',
  'chevron',
  'homePlate',
  'triangle',
  'rtTriangle',
  'diamond',
  'parallelogram',
  'trapezoid',
  'pentagon',
  'hexagon',
  'octagon',
  'plus',
  'mathPlus',
  'flowChartDecision',
  'flowChartInputOutput',
  'flowChartPreparation',
  'flowChartDocument',
])

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function adjustment(
  values: Record<string, number>,
  name: string,
  fallback: number,
  min = 0,
  max = 1,
): number {
  const value = values[name]
  return clamp(Number.isFinite(value) ? value : fallback, min, max)
}

function closed(
  width: number,
  height: number,
  points: [number, number][],
): ShapePathCommand[] {
  const commands: ShapePathCommand[] = []
  for (const [rawX, rawY] of points) {
    const x = clamp(rawX, 0, width)
    const y = clamp(rawY, 0, height)
    commands.push(commands.length === 0 ? { type: 'move', x, y } : { type: 'line', x, y })
  }
  const first = points[0]
  if (first) {
    commands.push({
      type: 'line',
      x: clamp(first[0], 0, width),
      y: clamp(first[1], 0, height),
    })
  }
  return commands
}

function horizontalArrow(
  width: number,
  height: number,
  direction: 'left' | 'right',
  shaftValue: number,
  headValue: number,
): ShapePathCommand[] {
  const shaft = height * shaftValue
  const head = Math.min(width, Math.min(width, height) * headValue)
  const center = height / 2
  const top = center - shaft / 2
  const bottom = center + shaft / 2
  if (direction === 'right') {
    return closed(width, height, [
      [0, top],
      [width - head, top],
      [width - head, 0],
      [width, center],
      [width - head, height],
      [width - head, bottom],
      [0, bottom],
    ])
  }
  return closed(width, height, [
    [width, top],
    [head, top],
    [head, 0],
    [0, center],
    [head, height],
    [head, bottom],
    [width, bottom],
  ])
}

function verticalArrow(
  width: number,
  height: number,
  direction: 'up' | 'down',
  shaftValue: number,
  headValue: number,
): ShapePathCommand[] {
  const shaft = width * shaftValue
  const head = Math.min(height, Math.min(width, height) * headValue)
  const center = width / 2
  const left = center - shaft / 2
  const right = center + shaft / 2
  if (direction === 'up') {
    return closed(width, height, [
      [center, 0],
      [width, head],
      [right, head],
      [right, height],
      [left, height],
      [left, head],
      [0, head],
    ])
  }
  return closed(width, height, [
    [left, 0],
    [right, 0],
    [right, height - head],
    [width, height - head],
    [center, height],
    [0, height - head],
    [left, height - head],
  ])
}

function leftRightArrow(
  width: number,
  height: number,
  shaftValue: number,
  headValue: number,
): ShapePathCommand[] {
  const shaft = height * shaftValue
  const head = Math.min(width / 2, Math.min(width, height) * headValue)
  const center = height / 2
  const top = center - shaft / 2
  const bottom = center + shaft / 2
  return closed(width, height, [
    [0, center],
    [head, 0],
    [head, top],
    [width - head, top],
    [width - head, 0],
    [width, center],
    [width - head, height],
    [width - head, bottom],
    [head, bottom],
    [head, height],
  ])
}

function upDownArrow(
  width: number,
  height: number,
  shaftValue: number,
  headValue: number,
): ShapePathCommand[] {
  const shaft = width * shaftValue
  const head = Math.min(height / 2, Math.min(width, height) * headValue)
  const center = width / 2
  const left = center - shaft / 2
  const right = center + shaft / 2
  return closed(width, height, [
    [center, 0],
    [width, head],
    [right, head],
    [right, height - head],
    [width, height - head],
    [center, height],
    [0, height - head],
    [left, height - head],
    [left, head],
    [0, head],
  ])
}

function diamond(width: number, height: number): ShapePathCommand[] {
  return closed(width, height, [
    [width / 2, 0],
    [width, height / 2],
    [width / 2, height],
    [0, height / 2],
  ])
}

function parallelogram(width: number, height: number, inset: number): ShapePathCommand[] {
  return closed(width, height, [
    [inset, 0],
    [width, 0],
    [width - inset, height],
    [0, height],
  ])
}

function hexagon(width: number, height: number, cut: number): ShapePathCommand[] {
  return closed(width, height, [
    [cut, 0],
    [width - cut, 0],
    [width, height / 2],
    [width - cut, height],
    [cut, height],
    [0, height / 2],
  ])
}

function plus(width: number, height: number, thickness: number): ShapePathCommand[] {
  const centerX = width / 2
  const centerY = height / 2
  const half = thickness / 2
  return closed(width, height, [
    [centerX - half, 0],
    [centerX + half, 0],
    [centerX + half, centerY - half],
    [width, centerY - half],
    [width, centerY + half],
    [centerX + half, centerY + half],
    [centerX + half, height],
    [centerX - half, height],
    [centerX - half, centerY + half],
    [0, centerY + half],
    [0, centerY - half],
    [centerX - half, centerY - half],
  ])
}

function documentPath(width: number, height: number): ShapePathCommand[] {
  return [
    { type: 'move', x: 0, y: 0 },
    { type: 'line', x: width, y: 0 },
    { type: 'line', x: width, y: height * 0.82 },
    {
      type: 'curve',
      x1: width * 0.72,
      y1: height,
      x2: width * 0.48,
      y2: height * 0.68,
      x: width * 0.22,
      y: height * 0.84,
    },
    {
      type: 'curve',
      x1: width * 0.12,
      y1: height * 0.93,
      x2: width * 0.05,
      y2: height * 0.9,
      x: 0,
      y: height * 0.84,
    },
    { type: 'line', x: 0, y: 0 },
  ]
}

/** Resolve one supported preset to a closed path in pixel coordinates. */
export function presetPath(
  preset: string,
  width: number,
  height: number,
  adjustments: Record<string, number> = {},
): ShapePathCommand[] | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 0 || height < 0) {
    return null
  }
  const w = width
  const h = height
  const short = Math.min(w, h)
  const adj = (name: string, fallback: number, min = 0, max = 1) =>
    adjustment(adjustments, name, fallback, min, max)

  switch (preset) {
    case 'leftArrow':
      return horizontalArrow(w, h, 'left', adj('adj1', 0.5, 0.02), adj('adj2', 0.5))
    case 'rightArrow':
      return horizontalArrow(w, h, 'right', adj('adj1', 0.5, 0.02), adj('adj2', 0.5))
    case 'upArrow':
      return verticalArrow(w, h, 'up', adj('adj1', 0.5, 0.02), adj('adj2', 0.5))
    case 'downArrow':
      return verticalArrow(w, h, 'down', adj('adj1', 0.5, 0.02), adj('adj2', 0.5))
    case 'leftRightArrow':
      return leftRightArrow(w, h, adj('adj1', 0.5, 0.02), adj('adj2', 0.5))
    case 'upDownArrow':
      return upDownArrow(w, h, adj('adj1', 0.5, 0.02), adj('adj2', 0.5))
    case 'chevron': {
      const notch = Math.min(w / 2, short * adj('adj', 0.5))
      return closed(w, h, [
        [0, 0],
        [w - notch, 0],
        [w, h / 2],
        [w - notch, h],
        [0, h],
        [notch, h / 2],
      ])
    }
    case 'homePlate': {
      const head = Math.min(w, short * adj('adj', 0.5))
      return closed(w, h, [
        [0, 0],
        [w - head, 0],
        [w, h / 2],
        [w - head, h],
        [0, h],
      ])
    }
    case 'triangle':
      return closed(w, h, [
        [w / 2, 0],
        [w, h],
        [0, h],
      ])
    case 'rtTriangle':
      return closed(w, h, [
        [0, 0],
        [0, h],
        [w, h],
      ])
    case 'diamond':
    case 'flowChartDecision':
      return diamond(w, h)
    case 'parallelogram':
    case 'flowChartInputOutput':
      return parallelogram(w, h, Math.min(w / 2, short * adj('adj', 0.25)))
    case 'trapezoid': {
      const inset = Math.min(w / 2, short * adj('adj', 0.25))
      return closed(w, h, [
        [inset, 0],
        [w - inset, 0],
        [w, h],
        [0, h],
      ])
    }
    case 'pentagon':
      return closed(w, h, [
        [w / 2, 0],
        [w, h * 0.38],
        [w * 0.82, h],
        [w * 0.18, h],
        [0, h * 0.38],
      ])
    case 'hexagon':
    case 'flowChartPreparation':
      return hexagon(w, h, Math.min(w / 2, short * adj('adj', 0.25)))
    case 'octagon': {
      const cut = Math.min(w / 2, h / 2, short * adj('adj', 0.29289))
      return closed(w, h, [
        [cut, 0],
        [w - cut, 0],
        [w, cut],
        [w, h - cut],
        [w - cut, h],
        [cut, h],
        [0, h - cut],
        [0, cut],
      ])
    }
    case 'plus':
    case 'mathPlus':
      return plus(w, h, short * adj('adj', 0.25, 0.05, 0.95))
    case 'flowChartDocument':
      return documentPath(w, h)
    default:
      return null
  }
}
