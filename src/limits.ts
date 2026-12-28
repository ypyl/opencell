/**
 * The limits a workbook must stay inside. The number appears in the message a
 * user reads, so the two can never drift.
 */
export const LIMITS = {
  fileBytes: 64 * 1024 * 1024,
  htmlFileBytes: 8 * 1024 * 1024,
  uncompressedBytes: 256 * 1024 * 1024,
  entries: 4096,
  sheets: 200,
  cellsPerSheet: 5_000_000,
  rows: 1_048_576,
  columns: 16_384,
  sharedStrings: 1_000_000,
  pictures: 500,
  chartSeries: 100,
  chartPoints: 10_000,
  tables: 4096,
  pictureBytes: 32 * 1024 * 1024,
} as const

export class WorkbookError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WorkbookError'
  }
}

/** Refuse rather than truncate: the caller shows this message and no grid. */
export function overLimit(what: string, limit: number): never {
  throw new WorkbookError(
    `This workbook is over the ${what} limit of ${limit.toLocaleString('en-US')}.`,
  )
}

export function notAWorkbook(detail: string): never {
  throw new WorkbookError(`This file is not a workbook that can be read: ${detail}.`)
}
