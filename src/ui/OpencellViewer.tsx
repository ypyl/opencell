import { MantineContext, MantineProvider } from '@mantine/core'
import { useContext } from 'react'
import { ViewerBody } from './ViewerBody'
import { useViewerState, ViewerStateContext, type ViewerState } from './viewer-state'

export type OpencellViewerProps = {
  /** The workbook file the host chose, or null for the empty state. */
  file: File | null
  /**
   * Sheet-qualified A1 references to highlight, for example
   * `['Sheet1!A1:A2', "'My Sheet'!B3:B6"]`. The first valid range is focused.
   */
  highlights?: string[]
}

function ViewerFrame({ state, highlights }: { state: ViewerState; highlights?: string[] }) {
  const outerTheme = useContext(MantineContext)
  const viewer = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 0,
      }}
    >
      <ViewerBody state={state} highlights={highlights} />
    </div>
  )

  return outerTheme ? (
    viewer
  ) : (
    <MantineProvider defaultColorScheme="auto">{viewer}</MantineProvider>
  )
}

function StandaloneViewer({ file, highlights }: OpencellViewerProps) {
  const state = useViewerState(file)
  return <ViewerFrame state={state} highlights={highlights} />
}

/**
 * The embeddable viewer. It reads the supplied file itself and draws every part
 * of the sheet view below a host's header, including tabs and zoom. The host
 * owns file selection and any saving.
 */
export function OpencellViewer({ file, highlights }: OpencellViewerProps) {
  const shared = useContext(ViewerStateContext)
  return shared ? (
    <ViewerFrame state={shared} highlights={highlights} />
  ) : (
    <StandaloneViewer file={file} highlights={highlights} />
  )
}
