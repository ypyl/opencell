import { LIMITS, overLimit } from '../limits'
import type { SheetTable } from '../model/types'
import type { Zip } from '../zip/zip'
import { resolveTable, type TableSource, type TableSpan } from '../xlsx/tables'
import type { ThemeScheme } from '../xlsx/theme'
import { relationshipsOf } from '../xlsx/drawing'
import { BiffRecordCursor } from './record'
import { BinaryReader } from './reader'
import type { XlsbStyles } from './styles'

const BEGIN_LIST = 0x0157
const END_LIST = 0x0158
const BEGIN_AFILTER = 0x00a1
const TABLE_STYLE_CLIENT = 0x0201

/** Read the table parts a binary sheet relates to, with the styles from its style part. */
export async function readXlsbTables(
  zip: Zip,
  sheetPart: string,
  styles: XlsbStyles,
  theme: ThemeScheme,
): Promise<SheetTable[]> {
  let relationships: Map<string, string>
  try {
    relationships = await relationshipsOf(zip, sheetPart)
  } catch {
    return []
  }
  const parts = [...relationships.values()].filter((target) => target.includes('/tables/'))
  if (parts.length === 0) return []
  if (parts.length > LIMITS.tables) overLimit('table', LIMITS.tables)

  const tables: SheetTable[] = []
  for (const part of parts) {
    if (!zip.entries.has(part)) continue
    try {
      const source = readTablePart(await zip.read(part))
      if (!source) continue
      if (!source.styleName) source.styleName = styles.defaultTableStyle
      tables.push(resolveTable(source, styles.tableStyles, styles.fragments, theme))
    } catch {
      continue
    }
  }
  return tables
}

function readTablePart(bytes: Uint8Array): TableSource | null {
  const cursor = new BiffRecordCursor(bytes)
  let source: TableSource | null = null

  for (let record = cursor.next(); record; record = cursor.next()) {
    const { id, data } = record
    if (id === END_LIST) break
    if (id === BEGIN_LIST) {
      const reader = new BinaryReader(data)
      const r1 = reader.u32() + 1
      const r2 = reader.u32() + 1
      const c1 = reader.u32() + 1
      const c2 = reader.u32() + 1
      reader.u32() // table type
      reader.u32() // table id
      reader.u32() // header row flag
      const totals = reader.u32()
      reader.u32() // flags
      const headerDxf = reader.u32()
      const dataDxf = reader.u32()
      reader.u32() // total row dxf
      reader.u32() // data border dxf
      const headerBorderDxf = reader.u32()
      reader.u32() // total border dxf
      source = {
        range: {
          fromRow: Math.min(r1, r2),
          fromColumn: Math.min(c1, c2),
          toRow: Math.max(r1, r2),
          toColumn: Math.max(c1, c2),
        },
        styleName: null,
        stripes: false,
        headerRowDxfId: dxfId(headerDxf),
        headerRowBorderDxfId: dxfId(headerBorderDxf),
        dataDxfId: dxfId(dataDxf),
        totalRowCount: totals === 0 ? 0 : 1,
        autoFilter: null,
      }
    } else if (id === TABLE_STYLE_CLIENT && source) {
      const reader = new BinaryReader(data)
      const flags = reader.u16()
      const name = reader.nullableWideString()
      source.styleName = name || null
      source.stripes = (flags & 0x04) !== 0
    } else if (id === BEGIN_AFILTER && source && data.length >= 16) {
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
      const r1 = view.getUint32(0, true) + 1
      const r2 = view.getUint32(4, true) + 1
      const c1 = view.getUint32(8, true) + 1
      const c2 = view.getUint32(12, true) + 1
      const filter: TableSpan = {
        fromRow: Math.min(r1, r2),
        fromColumn: Math.min(c1, c2),
        toRow: Math.max(r1, r2),
        toColumn: Math.max(c1, c2),
      }
      source.autoFilter = filter
    }
  }
  return source
}

function dxfId(value: number): number {
  return value === 0xffffffff ? -1 : value
}
