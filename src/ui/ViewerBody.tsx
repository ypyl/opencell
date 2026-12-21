import {
  ActionBar,
  Alert,
  Group,
  Scroller,
  Stack,
  Tabs,
  Text,
} from '@mantine/core'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { cellKey, sameRange, type FilterTarget, type InternalLink, type Workbook } from '../model/types'
import { listValidationAt } from '../model/validation'
import { columnName } from './column-name'
import { Grid } from './Grid'
import { resolveHighlights } from './highlights'
import { findMatches } from './search'
import { ValueBar } from './ValueBar'
import type { ViewerState } from './viewer-state'

const ZOOM_LEVELS = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400]

type ActiveFilter = FilterTarget & { workbook: Workbook | null; sheet: string; value: string }

const ZOOM_BUTTON: CSSProperties = {
  width: 26,
  height: 26,
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: 'var(--mantine-color-text)',
  cursor: 'pointer',
  fontSize: 18,
  lineHeight: 1,
}

const VALIDATION_SELECT: CSSProperties = {
  height: 24,
  maxWidth: 140,
  padding: '0 4px',
  border: '1px solid var(--mantine-color-default-border)',
  borderRadius: 4,
  background: 'var(--mantine-color-body)',
  color: 'var(--mantine-color-text)',
  fontSize: 12,
  flex: 'none',
}

const SEARCH_INPUT: CSSProperties = {
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 0,
  minWidth: 80,
  height: 24,
  padding: '2px 6px',
  border: '1px solid var(--mantine-color-default-border)',
  borderRadius: 4,
  background: 'var(--mantine-color-body)',
  color: 'var(--mantine-color-text)',
  fontSize: 12,
}

const SEARCH_BUTTON: CSSProperties = {
  ...ZOOM_BUTTON,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 20,
  height: 22,
  fontSize: 12,
}

const SEARCH_TOGGLE_BUTTON: CSSProperties = {
  ...SEARCH_BUTTON,
  width: 26,
  height: 26,
  borderRadius: 4,
}

/** The next zoom level up or down from the current one, in the spreadsheet scale. */
function stepZoom(current: number, direction: 1 | -1): number {
  const percent = Math.round(current * 100)
  if (direction > 0) {
    const next = ZOOM_LEVELS.find((value) => value > percent) ?? ZOOM_LEVELS[ZOOM_LEVELS.length - 1]
    return next / 100
  }
  const lower = [...ZOOM_LEVELS].reverse().find((value) => value < percent) ?? ZOOM_LEVELS[0]
  return lower / 100
}

/** The label colour with enough contrast against a filled tab's background. */
function tabInk(color: string): string {
  const [red, green, blue] = color.match(/\d+/g)?.map(Number) ?? [0, 0, 0]
  return (red * 299 + green * 587 + blue * 114) / 1000 > 150 ? '#000000' : '#ffffff'
}

/** The lock a protected sheet carries before its name on the tab. */
function LockIcon() {
  return (
    <span
      data-testid="tab-lock"
      aria-hidden="true"
      title="Protected sheet"
      style={{ display: 'inline-flex', alignItems: 'center', marginRight: 4 }}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3.5" y="7" width="9" height="6.5" rx="1" />
        <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
      </svg>
    </span>
  )
}

function SearchIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </svg>
  )
}

function ChevronIcon({ up = false, size = 14 }: { up?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={up ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'} />
    </svg>
  )
}

/**
 * Everything the viewer draws below the host's header: messages, the selected
 * cell bar, the grid, and the bottom bar with sheet tabs and zoom.
 */
export function ViewerBody({
  state,
  highlights,
}: {
  state: ViewerState
  highlights?: string[]
}) {
  const {
    workbook,
    workbookVersion,
    sheets,
    sheet,
    active,
    setActive,
    error,
    notice,
    setNotice,
    edits,
    sheetEdits,
    selected,
    setSelected,
    selectedValue,
    setZoomOverride,
    effectiveZoom,
    opening,
    handleEdit,
  } = state

  const [search, setSearch] = useState<{ workbook: Workbook | null; query: string; activeMatch: number }>({
    workbook,
    query: '',
    activeMatch: 0,
  })
  const [searchBar, setSearchBar] = useState<{ workbook: Workbook | null; open: boolean }>({
    workbook,
    open: false,
  })
  const searchOpen = searchBar.workbook === workbook && searchBar.open
  const setSearchOpen = (open: boolean) => setSearchBar({ workbook, open })
  const searchInputRef = useRef<HTMLInputElement>(null)
  const sameWorkbook = search.workbook === workbook
  const query = sameWorkbook ? search.query : ''
  const activeMatch = sameWorkbook ? search.activeMatch : 0
  const updateSearch = (patch: Partial<Pick<typeof search, 'query' | 'activeMatch'>>) => {
    setSearch((previous) => {
      const current = previous.workbook === workbook ? previous : { workbook, query: '', activeMatch: 0 }
      return { ...current, ...patch }
    })
  }
  const closeSearch = () => {
    setSearchOpen(false)
    updateSearch({ query: '', activeMatch: 0 })
  }
  const toggleSearch = () => {
    if (searchOpen) closeSearch()
    else setSearchOpen(true)
  }
  const runSearch = () => {
    updateSearch({ query, activeMatch: 0 })
    searchInputRef.current?.focus()
  }
  const lastSearchTarget = useRef('')
  const linkSequence = useRef(0)
  const [linkFocus, setLinkFocus] = useState<{
    workbook: Workbook | null
    key: string
    row: number
    column: number
  } | null>(null)
  const pendingLinkFocus = linkFocus && linkFocus.workbook === workbook ? linkFocus : null
  const [filterMenu, setFilterMenu] = useState<{
    workbook: Workbook | null
    sheet: string
    target: FilterTarget
  } | null>(null)
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  const openFilter =
    filterMenu && filterMenu.workbook === workbook && filterMenu.sheet === sheet?.name
      ? filterMenu.target
      : null
  const sheetFilters = useMemo(
    () =>
      sheet
        ? activeFilters.filter(
            (filter) =>
              filter.workbook === workbook &&
              filter.sheet === sheet.name &&
              (sheet.autoFilters ?? []).some((range) => sameRange(range, filter.range)),
          )
        : [],
    [activeFilters, workbook, sheet],
  )
  const columnFilter = openFilter
    ? sheetFilters.find(
        (filter) =>
          filter.column === openFilter.column && sameRange(filter.range, openFilter.range),
      ) ?? null
    : null
  const filterValues = useMemo(() => {
    if (!sheet || !openFilter) return []
    const values = new Set<string>()
    for (let row = openFilter.range.r1 + 1; row <= openFilter.range.r2; row += 1) {
      const key = cellKey(row, openFilter.column)
      const display = sheetEdits.get(key) ?? sheet.cells.get(key)?.display ?? ''
      if (display !== '') values.add(display)
    }
    return [...values].sort((a, b) => a.localeCompare(b))
  }, [sheet, sheetEdits, openFilter])
  const displaySheet = useMemo(() => {
    if (!sheet || sheetFilters.length === 0) return sheet
    const hidden = new Set<number>()
    for (const filter of sheetFilters) {
      for (let row = filter.range.r1 + 1; row <= filter.range.r2; row += 1) {
        const key = cellKey(row, filter.column)
        const display = sheetEdits.get(key) ?? sheet.cells.get(key)?.display ?? ''
        if (display !== filter.value) hidden.add(row)
      }
    }
    if (hidden.size === 0) return sheet
    return { ...sheet, hiddenRows: [...sheet.hiddenRows, ...hidden] }
  }, [sheet, sheetEdits, sheetFilters])
  const matches = useMemo(() => findMatches(sheets, edits, query), [sheets, edits, query])
  const matchIndex = matches.length === 0 ? -1 : Math.min(activeMatch, matches.length - 1)
  const currentMatch = matchIndex >= 0 ? matches[matchIndex] : null
  const searchTarget = currentMatch
    ? `${workbookVersion}:${query}:${matchIndex}:${currentMatch.sheet}:${currentMatch.row}:${currentMatch.column}`
    : ''
  const searchCount =
    query === ''
      ? ''
      : currentMatch
        ? `${matchIndex + 1} of ${matches.length}`
        : 'No matches'

  useEffect(() => {
    if (!currentMatch) {
      lastSearchTarget.current = ''
      return
    }
    if (lastSearchTarget.current === searchTarget) return
    lastSearchTarget.current = searchTarget
    const index = sheets.findIndex((item) => item.name === currentMatch.sheet)
    if (index >= 0 && index !== active) setActive(index)
  }, [currentMatch, searchTarget, sheets, active, setActive])

  const matchSets = useMemo(() => {
    const bySheet = new Map<string, Set<string>>()
    for (const match of matches) {
      const set = bySheet.get(match.sheet) ?? new Set<string>()
      set.add(cellKey(match.row, match.column))
      bySheet.set(match.sheet, set)
    }
    return bySheet
  }, [matches])

  const stepMatch = (delta: number) => {
    if (matches.length === 0) return
    const current = Math.min(activeMatch, matches.length - 1)
    updateSearch({ activeMatch: (current + delta + matches.length) % matches.length })
  }

  const followInternalLink = (target: InternalLink) => {
    const index = sheets.findIndex((item) => item.name.toLowerCase() === target.sheet.toLowerCase())
    if (index < 0) return
    updateSearch({ query: '', activeMatch: 0 })
    setFilterMenu(null)
    setActiveFilters([])
    linkSequence.current += 1
    if (index !== active) setActive(index)
    setLinkFocus({
      workbook,
      key: `link:${workbookVersion}:${linkSequence.current}`,
      row: target.row,
      column: target.column,
    })
  }

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      stepMatch(event.shiftKey ? -1 : 1)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeSearch()
    }
  }

  const undrawable = sheet ? sheet.images.filter((image) => !image.src).length : 0
  const missingShapes = sheet ? sheet.skippedShapes : 0

  const highlightsJson = JSON.stringify(Array.isArray(highlights) ? highlights : [])
  // shortcut: highlight list length is host-controlled and re-resolved per render, upgrade when highlights become user-generated or editable
  const resolved = resolveHighlights(highlights, sheets)
  const currentHighlights = sheet ? (resolved.bySheet.get(sheet.name) ?? []) : []
  const targetIndex = resolved.first
    ? sheets.findIndex((item) => item.name === resolved.first?.sheet)
    : -1
  const focusKey = `${workbookVersion}:${highlightsJson}`
  const [handledFocusKey, setHandledFocusKey] = useState('')
  const focusHandled = useCallback((key: string) => {
    setHandledFocusKey(key)
  }, [])

  useEffect(() => {
    if (!highlightsJson || highlightsJson === '[]' || targetIndex < 0) {
      if (handledFocusKey) void Promise.resolve().then(() => setHandledFocusKey(''))
      return
    }
    if (handledFocusKey === focusKey) return
    if (targetIndex !== active) setActive(targetIndex)
  }, [focusKey, highlightsJson, targetIndex, active, setActive, handledFocusKey])

  const pendingFocus =
    resolved.first && targetIndex >= 0 && targetIndex === active && handledFocusKey !== focusKey
      ? { key: focusKey, row: resolved.first.r1, column: resolved.first.c1 }
      : null

  const searchFocus =
    currentMatch && currentMatch.sheet === sheet?.name
      ? { key: `search:${searchTarget}`, row: currentMatch.row, column: currentMatch.column }
      : null
  const gridFocus = pendingLinkFocus ?? searchFocus ?? (currentMatch ? null : pendingFocus)
  const onGridFocused = (key: string) => {
    if (pendingLinkFocus && key === pendingLinkFocus.key) {
      setLinkFocus(null)
      return
    }
    if (pendingFocus && key === pendingFocus.key) focusHandled(key)
  }
  const activeSearchMatches = sheet ? matchSets.get(sheet.name) : undefined
  const currentMatchOnSheet =
    currentMatch && currentMatch.sheet === sheet?.name
      ? cellKey(currentMatch.row, currentMatch.column)
      : null
  const listValidation = sheet
    ? listValidationAt(sheet.validations, selected.row, selected.column)
    : null
  const toggleFilterColumn = (target: FilterTarget) => {
    if (!sheet) return
    if (
      openFilter &&
      openFilter.column === target.column &&
      sameRange(openFilter.range, target.range)
    ) {
      setFilterMenu(null)
      return
    }
    setFilterMenu({ workbook, sheet: sheet.name, target })
  }
  const chooseFilterValue = (value: string) => {
    if (!sheet || !openFilter) return
    const sheetName = sheet.name
    const chosen = openFilter
    setActiveFilters((previous) => {
      const rest = previous.filter(
        (filter) =>
          !(
            filter.workbook === workbook &&
            filter.sheet === sheetName &&
            filter.column === chosen.column &&
            sameRange(filter.range, chosen.range)
          ),
      )
      return value === ''
        ? rest
        : [
            ...rest,
            {
              workbook,
              sheet: sheetName,
              range: chosen.range,
              column: chosen.column,
              value,
            },
          ]
    })
  }
  const chooseListValue = (value: string) => {
    const cell = sheet?.cells.get(cellKey(selected.row, selected.column))
    if (cell?.formula) {
      setNotice('That cell holds a formula. This product cannot recalculate, so it is read only.')
      return
    }
    handleEdit(selected, value)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {error ? (
        <Alert color="red" m="md" title="This file cannot be read">
          {error}
        </Alert>
      ) : null}

      {notice ? (
        <Alert color="yellow" m="md" title="That cell cannot be edited" withCloseButton onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      ) : null}

      {workbook?.hasExternalLinks ? (
        <Alert
          color="yellow"
          m="xs"
          py={4}
          px="xs"
          title="External links are not updated"
          data-testid="external-links-notice"
        >
          This workbook contains external links. Their linked values are shown as the file stored them and are not updated.
        </Alert>
      ) : null}

      {opening ? (
        <Stack
          align="center"
          justify="center"
          style={{ flex: 1 }}
          gap={4}
          role="status"
          aria-live="polite"
          data-testid="opening"
        >
          <Text size="sm">Opening {opening}...</Text>
          <Text size="xs" c="dimmed">
            Reading its cells here. Nothing is uploaded.
          </Text>
        </Stack>
      ) : sheet ? (
        <>
          <Group
            gap="xs"
            px="xs"
            py={4}
            wrap="nowrap"
            data-testid="name-and-value"
            style={{ alignItems: 'flex-start' }}
          >
            <Text
              size="xs"
              w={56}
              ta="center"
              fw={600}
              data-testid="cell-name"
              style={{ flex: 'none', height: 28, lineHeight: '28px' }}
            >
              {columnName(selected.column)}
              {selected.row}
            </Text>
            <ValueBar value={selectedValue} />
            {openFilter ? (
              <select
                data-testid="filter-values"
                aria-label="Filter values"
                value={columnFilter?.value ?? ''}
                onChange={(event) => chooseFilterValue(event.target.value)}
                style={VALIDATION_SELECT}
              >
                <option value="">All</option>
                {filterValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            ) : null}
            {listValidation ? (
              <select
                data-testid="validation-list"
                aria-label="Choose a value"
                value={selectedValue}
                onChange={(event) => chooseListValue(event.target.value)}
                style={VALIDATION_SELECT}
              >
                {listValidation.allowBlank ? <option value="">Blank</option> : null}
                {listValidation.values.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
                {selectedValue !== '' && !listValidation.values.includes(selectedValue) ? (
                  <option value={selectedValue}>{selectedValue}</option>
                ) : null}
              </select>
            ) : null}
          </Group>
          {undrawable > 0 || missingShapes > 0 ? (
            <Text size="xs" c="dimmed" px="xs" py={2} data-testid="picture-notice">
              {[
                undrawable > 0
                  ? `${undrawable} picture${undrawable === 1 ? '' : 's'}`
                  : null,
                missingShapes > 0
                  ? `${missingShapes} shape${missingShapes === 1 ? '' : 's'}`
                  : null,
              ]
                .filter(Boolean)
                .join(' and ')}{' '}
              on this sheet cannot be drawn: the file stores{' '}
              {undrawable + missingShapes === 1 ? 'it' : 'them'} in a form this viewer
              does not read.
            </Text>
          ) : null}
          <div style={{ flex: 1, minHeight: 0 }}>
            <Grid
              key={sheet.name}
              sheet={displaySheet}
              styles={workbook?.styles ?? []}
              edits={sheetEdits}
              onEdit={handleEdit}
              onRefuse={setNotice}
              selected={selected}
              onSelect={setSelected}
              onInternalLink={followInternalLink}
              onFilterColumn={toggleFilterColumn}
              filterColumn={openFilter}
              zoom={effectiveZoom}
              highlights={currentHighlights}
              searchMatches={activeSearchMatches}
              currentSearchMatch={currentMatchOnSheet}
              focus={gridFocus}
              onFocused={onGridFocused}
            />
          </div>
          <div
            data-testid="bottom-bar"
            style={{ display: 'flex', alignItems: 'stretch', height: 32 }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <Tabs
                value={String(active)}
                onChange={(value) => {
                  setFilterMenu(null)
                  setActiveFilters([])
                  setActive(Number(value))
                }}
                radius={0}
              >
                <Tabs.List>
                  <Scroller>
                    {sheets.map((item, index) => {
                      const selectedTab = String(active) === String(index)
                      const colored = item.protected ? null : item.tabColor
                      const filled = !selectedTab && colored ? colored : null
                      const tabStyle: CSSProperties = {
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: 32,
                        padding: '0 11px',
                        fontSize: 13,
                        lineHeight: 1,
                        ...(filled ? { background: filled, color: tabInk(filled) } : {}),
                      }
                      return (
                        <Tabs.Tab
                          key={item.name}
                          value={String(index)}
                          style={tabStyle}
                        >
                          {item.protected ? <LockIcon /> : null}
                          {item.name}
                          {selectedTab && colored ? (
                            <span
                              data-testid="tab-colour"
                              aria-hidden="true"
                              style={{
                                position: 'absolute',
                                left: 8,
                                right: 8,
                                bottom: 2,
                                height: 3,
                                borderRadius: 2,
                                background: colored,
                              }}
                            />
                          ) : null}
                        </Tabs.Tab>
                      )
                    })}
                  </Scroller>
                </Tabs.List>
              </Tabs>
            </div>
            <div
              data-testid="zoom-controls"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '0 10px',
                // Part of the tab bar: no box of its own, only the rule that divides
                // it from the tabs, at the same height as the strip.
                borderLeft: '1px solid var(--mantine-color-default-border)',
                flex: 'none',
              }}
            >
              <button
                type="button"
                data-testid="zoom-out"
                aria-label="Zoom out"
                onClick={() => setZoomOverride(stepZoom(effectiveZoom, -1))}
                style={ZOOM_BUTTON}
              >
                −
              </button>
              <Text
                size="sm"
                w={48}
                ta="center"
                data-testid="zoom-level"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {Math.round(effectiveZoom * 100)}%
              </Text>
              <button
                type="button"
                data-testid="zoom-in"
                aria-label="Zoom in"
                onClick={() => setZoomOverride(stepZoom(effectiveZoom, 1))}
                style={ZOOM_BUTTON}
              >
                +
              </button>
            </div>
            <div
              data-testid="search-toggle-wrap"
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '0 8px',
                borderLeft: '1px solid var(--mantine-color-default-border)',
                flex: 'none',
              }}
            >
              <button
                type="button"
                data-testid="search-toggle"
                aria-label="Search"
                aria-pressed={searchOpen}
                title="Search"
                onClick={toggleSearch}
                style={{
                  ...SEARCH_TOGGLE_BUTTON,
                  background: searchOpen ? 'var(--mantine-color-default-hover)' : 'transparent',
                }}
              >
                <SearchIcon />
              </button>
            </div>
          </div>
          <ActionBar
            opened={searchOpen}
            onClose={closeSearch}
            closeOnEscape
            aria-label="Search bar"
            data-testid="search-action-bar"
            position={{ bottom: 44, left: 0, right: 0 }}
            radius="md"
            shadow="md"
            styles={{ root: { width: 'min(520px, calc(100vw - 32px))' } }}
          >
            <div
              data-testid="search-controls"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                flexGrow: 1,
                flexShrink: 1,
                flexBasis: 0,
                minWidth: 0,
              }}
            >
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Find"
                placeholder="Find"
                autoFocus
                value={query}
                onChange={(event) => {
                  updateSearch({ query: event.target.value, activeMatch: 0 })
                }}
                onKeyDown={onSearchKeyDown}
                style={SEARCH_INPUT}
              />
              <button
                type="button"
                data-testid="search-run"
                aria-label="Run search"
                title="Run search"
                onClick={runSearch}
                style={SEARCH_BUTTON}
              >
                <SearchIcon size={14} />
              </button>
              <Text
                size="xs"
                c="dimmed"
                data-testid="search-count"
                aria-live="polite"
                style={{ textAlign: 'left', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
              >
                {searchCount}
              </Text>
              <button
                type="button"
                aria-label="Previous match"
                disabled={matches.length === 0}
                onClick={() => stepMatch(-1)}
                style={{ ...SEARCH_BUTTON, opacity: matches.length === 0 ? 0.4 : 1 }}
              >
                <ChevronIcon up />
              </button>
              <button
                type="button"
                aria-label="Next match"
                disabled={matches.length === 0}
                onClick={() => stepMatch(1)}
                style={{ ...SEARCH_BUTTON, opacity: matches.length === 0 ? 0.4 : 1 }}
              >
                <ChevronIcon />
              </button>
            </div>
            <ActionBar.Divider />
            <ActionBar.CloseButton aria-label="Close search" />
          </ActionBar>
        </>
      ) : (
        <Stack align="center" justify="center" style={{ flex: 1 }} gap={4}>
          <Text size="sm">No workbook open.</Text>
          <Text size="xs" c="dimmed">
            Choose a workbook to read its cells here.
          </Text>
        </Stack>
      )}
    </div>
  )
}
