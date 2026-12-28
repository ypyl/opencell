import {
  BOF,
  CONTINUE,
  EOF,
  FILEPASS,
  SST,
  boundsheet,
  concat,
  record,
  u16,
  u32,
} from './biff-builder'
import { buildCompoundFile } from './cfb-builder'

export type SheetSpec = { name: string; records: Uint8Array[]; hidden?: boolean }

export type XlsOptions = {
  /** The SST payload and its continuations, in order. */
  sst?: number[][]
  /** Records that belong to the workbook globals, such as XF and FORMAT. */
  globals?: Uint8Array[]
  filePass?: boolean
  version?: number
}

/**
 * A complete legacy workbook: a globals stream that points at one substream per
 * sheet, all inside a compound file.
 */
export function buildXls(sheets: SheetSpec[], options: XlsOptions = {}): Uint8Array {
  const version = options.version ?? 0x0600

  const sheetStreams = sheets.map((sheet) =>
    concat([record(BOF, [...u16(version), 0, 0, 0, 0]), ...sheet.records, record(EOF, [])]),
  )

  const sstOf = (parts: number[][]) =>
    parts.map((part, index) => (index === 0 ? record(SST, part) : record(CONTINUE, part)))

  const globals = (offsets: number[]) =>
    concat([
      record(BOF, [...u16(version), 0, 0, 0, 0]),
      ...(options.filePass ? [record(FILEPASS, [0, 0])] : []),
      ...sheets.map((sheet, index) => boundsheet(sheet.name, offsets[index], sheet.hidden ? 1 : 0)),
      ...(options.globals ?? []),
      ...(options.sst ? sstOf(options.sst) : []),
      record(EOF, []),
    ])

  // The globals length does not depend on the offset values, so measure once.
  const size = globals(sheets.map(() => 0)).length
  const offsets: number[] = []
  let at = size
  for (const stream of sheetStreams) {
    offsets.push(at)
    at += stream.length
  }

  return buildCompoundFile([
    { name: 'Workbook', data: concat([globals(offsets), ...sheetStreams]) },
  ])
}

/** An eight-bit shared string, as the SST stores it. */
export function sstText(value: string): number[] {
  return [...u16(value.length), 0, ...Uint8Array.from(value, (c) => c.charCodeAt(0) & 0xff)]
}

/** A rich eight-bit shared string with formatting runs after its text. */
export function sstRichText(
  value: string,
  runs: { ich: number; ifnt: number }[],
): number[] {
  return [
    ...u16(value.length),
    0x08,
    ...u16(runs.length),
    ...Uint8Array.from(value, (c) => c.charCodeAt(0) & 0xff),
    ...runs.flatMap((run) => [...u16(run.ich), ...u16(run.ifnt)]),
  ]
}

/** The header of an SST record with `unique` strings following. */
export function sstHeader(unique: number): number[] {
  return [...u32(unique), ...u32(unique)]
}
