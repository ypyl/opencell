import { useEffect, useMemo, useState } from 'react'
import { LIMITS, overLimit } from '../limits'
import { cellKey, type Workbook } from '../model/types'
import { readWorkbook } from '../read'
import { buildSearchIndex } from './search'

/** The visible-sheet index the viewer starts on for a parsed workbook. */
function startSheet(workbook: Workbook): number {
  if (workbook.activeSheet === undefined) return 0
  const target = workbook.sheets[workbook.activeSheet]
  if (!target || target.hidden) return 0
  return workbook.sheets
    .slice(0, workbook.activeSheet)
    .filter((sheet) => !sheet.hidden).length
}

/**
 * The state the viewer keeps for one supplied file: the parsed workbook, the
 * active sheet, selection, zoom, and the opening/error states. A host passes a
 * file; a new file cancels the previous read and resets the view.
 */
export function useViewerState(file: File | null) {
  const [workbook, setWorkbook] = useState<Workbook | null>(null)
  const [active, setActive] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState({ row: 1, column: 1 })
  const [zoomOverride, setZoomOverride] = useState<number | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [workbookVersion, setWorkbookVersion] = useState(0)

  useEffect(() => {
    let live = true
    const controller = new AbortController()

    void (async () => {
      if (!file) {
        setWorkbook(null)
        setError(null)
        setOpening(null)
        setActive(0)
        setSelected({ row: 1, column: 1 })
        setZoomOverride(null)
        return
      }

      setError(null)
      setWorkbook(null)
      setSelected({ row: 1, column: 1 })
      setOpening(file.name)

      try {
        if (file.size > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)
        const bytes = new Uint8Array(await file.arrayBuffer())
        if (!live) return
        const parsed = await readWorkbook(bytes, { signal: controller.signal })
        if (!live) return
        setWorkbook(parsed)
        setWorkbookVersion((version) => version + 1)
        const start = startSheet(parsed)
        setActive(start)
        const visible = parsed.sheets.filter((sheet) => !sheet.hidden)
        const startSheetValue = visible[start]
        const saved = startSheetValue?.activeCell
        setSelected(
          saved && saved.row >= 1 && saved.column >= 1 && saved.row <= startSheetValue.rowCount && saved.column <= startSheetValue.columnCount
            ? saved
            : { row: 1, column: 1 },
        )
        setZoomOverride(null)
      } catch (cause) {
        if (!live) return
        if (cause instanceof Error && cause.name === 'AbortError') return
        setError(cause instanceof Error ? cause.message : 'This file could not be read.')
      } finally {
        if (live) setOpening(null)
      }
    })()

    return () => {
      live = false
      controller.abort()
    }
  }, [file])

  const sheets = useMemo(
    () => (workbook ? workbook.sheets.filter((sheet) => !sheet.hidden) : []),
    [workbook],
  )
  const searchIndex = useMemo(() => buildSearchIndex(sheets), [sheets])
  const sheet = sheets[active]
  const effectiveZoom = zoomOverride ?? sheet?.zoom ?? 1
  const selectedValue =
    sheet?.cells.get(cellKey(selected.row, selected.column))?.display ?? ''

  return {
    workbook,
    workbookVersion,
    sheets,
    searchIndex,
    sheet,
    active,
    setActive,
    error,
    selected,
    setSelected,
    selectedValue,
    zoomOverride,
    setZoomOverride,
    effectiveZoom,
    opening,
  }
}

export type ViewerState = ReturnType<typeof useViewerState>
