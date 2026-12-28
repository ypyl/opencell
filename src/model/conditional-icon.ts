export type IconAppearance = {
  glyph: string
  color: string
}

export type IconChoice = {
  iconSet: string
  index: number
}

const ICON_SET_SIZES: Record<string, number> = {
  '3Arrows': 3,
  '3ArrowsGray': 3,
  '3Flags': 3,
  '3TrafficLights1': 3,
  '3TrafficLights2': 3,
  '3Signs': 3,
  '3Symbols': 3,
  '3Symbols2': 3,
  '4Arrows': 4,
  '4ArrowsGray': 4,
  '4RedToBlack': 4,
  '4Rating': 4,
  '4TrafficLights': 4,
  '5Arrows': 5,
  '5ArrowsGray': 5,
  '5Rating': 5,
  '5Quarters': 5,
  '3Stars': 3,
  '3Triangles': 3,
  '5Boxes': 5,
}

export function iconSetSize(iconSet: string): number | null {
  return ICON_SET_SIZES[iconSet] ?? null
}

const RED = 'rgb(207, 0, 0)'
const ORANGE = 'rgb(255, 120, 0)'
const AMBER = 'rgb(255, 192, 0)'
const LIGHT_GREEN = 'rgb(146, 208, 80)'
const GREEN = 'rgb(0, 176, 80)'
const BLUE = 'rgb(68, 114, 196)'
const SIGNALS = [RED, ORANGE, AMBER, LIGHT_GREEN, GREEN]

function signalColors(index: number, count: number): string {
  if (count <= 3) return [RED, AMBER, GREEN][Math.min(index, 2)]!
  if (count === 4) return [RED, ORANGE, LIGHT_GREEN, GREEN][Math.min(index, 3)]!
  return SIGNALS[Math.min(index, SIGNALS.length - 1)]!
}

function arrows(count: number): string[] {
  if (count <= 3) return ['▼', '▶', '▲']
  if (count === 4) return ['▼', '↘', '↗', '▲']
  return ['▼', '↘', '▶', '↗', '▲']
}

/** The marker and colour the product draws for one band of a built-in icon set. */
export function iconAppearance(iconSet: string, index: number, count: number): IconAppearance {
  const at = Math.min(Math.max(0, index), Math.max(0, count - 1))
  if (iconSet.includes('Arrows')) {
    const glyphs = arrows(count)
    const gray = iconSet.includes('Gray')
    const colors = ['rgb(89, 89, 89)', 'rgb(127, 127, 127)', 'rgb(166, 166, 166)', 'rgb(191, 191, 191)', 'rgb(217, 217, 217)']
    return {
      glyph: glyphs[Math.min(at, glyphs.length - 1)]!,
      color: gray
        ? colors[Math.min(at, colors.length - 1)]!
        : signalColors(at, count),
    }
  }
  if (iconSet === '3Flags') {
    return { glyph: '⚑', color: [RED, AMBER, GREEN][Math.min(at, 2)]! }
  }
  if (iconSet === '3TrafficLights1' || iconSet === '3TrafficLights2') {
    return { glyph: '●', color: [RED, AMBER, GREEN][Math.min(at, 2)]! }
  }
  if (iconSet === '4TrafficLights') {
    return {
      glyph: '●',
      color: ['rgb(0, 0, 0)', RED, AMBER, GREEN][Math.min(at, 3)]!,
    }
  }
  if (iconSet === '4RedToBlack') {
    return {
      glyph: '●',
      color: ['rgb(0, 0, 0)', 'rgb(102, 0, 0)', 'rgb(192, 0, 0)', RED][Math.min(at, 3)]!,
    }
  }
  if (iconSet === '3Signs' || iconSet === '3Symbols' || iconSet === '3Symbols2') {
    return {
      glyph: ['✖', '!', '✔'][Math.min(at, 2)]!,
      color: [RED, AMBER, GREEN][Math.min(at, 2)]!,
    }
  }
  if (iconSet === '4Rating' || iconSet === '5Rating') {
    return { glyph: '▮'.repeat(at + 1), color: BLUE }
  }
  if (iconSet === '5Quarters') {
    return {
      glyph: ['○', '◔', '◑', '◕', '●'][Math.min(at, 4)]!,
      color: BLUE,
    }
  }
  if (iconSet === '3Stars') {
    return { glyph: '★'.repeat(at + 1), color: AMBER }
  }
  if (iconSet === '3Triangles') {
    return { glyph: '▲', color: [RED, AMBER, GREEN][Math.min(at, 2)]! }
  }
  if (iconSet === '5Boxes') {
    return { glyph: '■'.repeat(at + 1), color: BLUE }
  }
  return { glyph: '●', color: [RED, AMBER, GREEN][Math.min(at, 2)]! }
}
