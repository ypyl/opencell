import { createContext, useEffect, useMemo, useState } from 'react'
import { LIMITS, overLimit } from '../limits'
import { cellKey, type Workbook } from '../model/types'
import { readWorkbook } from '../read'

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
 * active sheet, in-memory edits, selection, zoom, and the opening/error states.
 * A host passes a file; a new file cancels the previous read and clears edits.
 */
export function useViewerState(file: File | null) {
  const [workbook, setWorkbook] = useState<Workbook | null>(null)
  const [active, setActive] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({})
  const [original, setOriginal] = useState<Uint8Array | null>(null)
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
        setOriginal(null)
        setError(null)
        setNotice(null)
        setEdits({})
        setOpening(null)
        setActive(0)
        setSelected({ row: 1, column: 1 })
        setZoomOverride(null)
        return
      }

      setError(null)
      setNotice(null)
      setWorkbook(null)
      setOriginal(null)
      setEdits({})
      setSelected({ row: 1, column: 1 })
      setOpening(file.name)

      try {
        if (file.size > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)
        const bytes = new Uint8Array(await file.arrayBuffer())
        if (!live) return
        const parsed = await readWorkbook(bytes, { signal: controller.signal })
        if (!live) return
        setOriginal(bytes)
        setWorkbook(parsed)
        setWorkbookVersion((version) => version + 1)
        setActive(startSheet(parsed))
        setSelected({ row: 1, column: 1 })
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
  const sheet = sheets[active]
  const effectiveZoom = zoomOverride ?? sheet?.zoom ?? 1

  // Rebuilt per render on purpose: the edit map is small, and a memo here trips
  // the React Compiler because the object is replaced rather than mutated.
  const sheetEdits = new Map(Object.entries(edits[sheet?.name ?? ''] ?? {}))
  const selectedValue =
    sheetEdits.get(cellKey(selected.row, selected.column)) ??
    sheet?.cells.get(cellKey(selected.row, selected.column))?.display ??
    ''

  const handleEdit = (cell: { row: number; column: number }, value: string) => {
    const name = sheet?.name
    if (!name) return
    setEdits((previous) => ({
      ...previous,
      [name]: { ...(previous[name] ?? {}), [cellKey(cell.row, cell.column)]: value },
    }))
  }

  return {
    workbook,
    workbookVersion,
    sheets,
    sheet,
    active,
    setActive,
    error,
    notice,
    setNotice,
    original,
    edits,
    sheetEdits,
    selected,
    setSelected,
    selectedValue,
    zoomOverride,
    setZoomOverride,
    effectiveZoom,
    opening,
    handleEdit,
  }
}

export type ViewerState = ReturnType<typeof useViewerState>

/**
 * Internal bridge for the demo host: App owns the same viewer state so its
 * header can save, while its main area still renders the public component.
 */
export const ViewerStateContext = createContext<ViewerState | null>(null)
