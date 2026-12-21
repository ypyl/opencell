import {
  Alert,
  AppShell,
  Button,
  FileButton,
  Group,
  MantineProvider,
  Text,
} from '@mantine/core'
import { useState } from 'react'
import { saveWorkbook } from './save'
import { OpencellViewer } from './index'
import { useViewerState, ViewerStateContext } from './ui/viewer-state'

/**
 * The demo host. It owns the header, file picker and Save a copy action, and
 * renders the published viewer component for the file the user chose.
 */
export function App() {
  const [file, setFile] = useState<File | null>(null)
  const [skipped, setSkipped] = useState<string[]>([])
  const state = useViewerState(file)
  const { original, sheet, sheetEdits } = state

  const save = async () => {
    if (!original || !sheet || !sheet.part) return

    const result = await saveWorkbook(original, sheet.part, sheetEdits)
    setSkipped(result.skipped)

    const blob = new Blob([result.bytes as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${sheet.name}-edited.xlsx`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <MantineProvider defaultColorScheme="auto">
      <ViewerStateContext.Provider value={state}>
        <AppShell header={{ height: 44 }} padding={0}>
          <AppShell.Header>
            <Group h="100%" px="md" justify="space-between" wrap="nowrap">
              <Text fw={600} size="sm">
                opencell
              </Text>
              <Group gap="xs">
                <FileButton
                  onChange={(next) => {
                    setSkipped([])
                    setFile(next)
                  }}
                  accept=".xlsx,.xls"
                >
                  {(props) => (
                    <Button {...props} size="xs" variant="light">
                      Open workbook
                    </Button>
                  )}
                </FileButton>
                <Button
                  size="xs"
                  variant="light"
                  onClick={save}
                  disabled={!sheet?.part || sheetEdits.size === 0}
                >
                  Save a copy
                </Button>
              </Group>
            </Group>
          </AppShell.Header>

          <AppShell.Main>
            <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100dvh - 44px)' }}>
              {skipped.length > 0 ? (
                <Alert color="yellow" m="md" title="These cells were not written">
                  {skipped.join(', ')}
                </Alert>
              ) : null}
              <div style={{ flex: 1, minHeight: 0 }}>
                <OpencellViewer file={file} />
              </div>
            </div>
          </AppShell.Main>
        </AppShell>
      </ViewerStateContext.Provider>
    </MantineProvider>
  )
}
