import { describe, expect, it } from 'vitest'
import type { ShapePathCommand } from '../model/types'
import { PATH_PRESETS, presetPath } from './preset-geometry'

type Point = { x: number; y: number }

function points(commands: ShapePathCommand[]): Point[] {
  const result: Point[] = []
  for (const command of commands) {
    if (command.type === 'curve') {
      result.push({ x: command.x1, y: command.y1 }, { x: command.x2, y: command.y2 })
    }
    result.push({ x: command.x, y: command.y })
  }
  return result
}

function closes(commands: ShapePathCommand[]): boolean {
  const first = commands[0]
  const last = commands[commands.length - 1]
  return Boolean(
    first &&
      last &&
      first.type !== 'curve' &&
      last.type !== 'curve' &&
      first.x === last.x &&
      first.y === last.y,
  )
}

function inside(commands: ShapePathCommand[], width: number, height: number): boolean {
  return points(commands).every(
    (point) =>
      point.x >= -1e-9 &&
      point.x <= width + 1e-9 &&
      point.y >= -1e-9 &&
      point.y <= height + 1e-9,
  )
}

describe('preset geometry', () => {
  it('draws every supported preset as a closed outline inside its box', () => {
    for (const preset of PATH_PRESETS) {
      const path = presetPath(preset, 120, 70)
      expect(path, preset).not.toBeNull()
      expect(path![0]?.type, preset).toBe('move')
      expect(path!.length, preset).toBeGreaterThan(2)
      expect(inside(path!, 120, 70), preset).toBe(true)
      expect(closes(path!), preset).toBe(true)
    }
  })

  it('uses default adjustments when a value is missing or unreadable', () => {
    for (const preset of ['rightArrow', 'chevron', 'parallelogram', 'plus']) {
      const normal = presetPath(preset, 120, 70, {})
      const broken = presetPath(preset, 120, 70, {
        adj: Number.NaN,
        adj1: Number.POSITIVE_INFINITY,
        adj2: -Infinity,
      })
      expect(broken, preset).toEqual(normal)
    }
  })

  it('keeps out-of-range adjustments inside the box and closes the outline', () => {
    for (const preset of [
      'rightArrow',
      'upArrow',
      'leftRightArrow',
      'chevron',
      'homePlate',
      'parallelogram',
      'trapezoid',
      'hexagon',
      'octagon',
      'plus',
    ]) {
      for (const value of [999999, -999999]) {
        const path = presetPath(preset, 120, 70, { adj: value, adj1: value, adj2: value })
        expect(path, preset).not.toBeNull()
        expect(inside(path!, 120, 70), `${preset} ${value}`).toBe(true)
        expect(closes(path!), `${preset} ${value}`).toBe(true)
      }
    }
  })

  it('changes an arrow outline when its head adjustments change', () => {
    const normal = presetPath('rightArrow', 120, 70, {})
    const adjusted = presetPath('rightArrow', 120, 70, { adj1: 0.8, adj2: 0.2 })
    expect(adjusted).not.toEqual(normal)
    expect(adjusted?.some((command) => command.type !== 'curve' && command.x === 120 - 14)).toBe(
      true,
    )
    expect(inside(adjusted!, 120, 70)).toBe(true)
  })

  it('returns null for a preset outside the table', () => {
    expect(presetPath('star5', 120, 70)).toBeNull()
  })
})
