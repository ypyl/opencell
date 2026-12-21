import type { ListValidation } from './types'

/** The first list validation covering a cell, or null when none constrains it. */
export function listValidationAt(
  validations: ListValidation[] | undefined,
  row: number,
  column: number,
): ListValidation | null {
  if (!validations) return null
  return (
    validations.find((validation) =>
      validation.ranges.some(
        (range) => row >= range.r1 && row <= range.r2 && column >= range.c1 && column <= range.c2,
      ),
    ) ?? null
  )
}
