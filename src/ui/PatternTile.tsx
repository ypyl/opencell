import type { FillPattern } from '../model/style'
import { patternTile } from './pattern-render'

/** The contents of an SVG `<pattern>` definition for one shape's fill. */
export function PatternTile({ pattern }: { pattern: FillPattern }) {
  const tile = patternTile(pattern)
  return (
    <>
      <rect
        width={tile.width}
        height={tile.height}
        fill={pattern.background ?? 'transparent'}
      />
      {tile.shapes.map((shape, index) =>
        shape.type === 'rect' ? (
          <rect
            key={index}
            x={shape.x}
            y={shape.y}
            width={shape.width}
            height={shape.height}
            fill={pattern.foreground}
          />
        ) : (
          <path
            key={index}
            d={shape.d}
            fill="none"
            stroke={pattern.foreground}
            strokeWidth={shape.width}
          />
        ),
      )}
    </>
  )
}
