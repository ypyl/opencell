import {
  AppShell,
  Button,
  FileButton,
  Group,
  MantineProvider,
  Text,
} from '@mantine/core'
import { useState } from 'react'
import { OpencellViewer } from './index'

/**
 * The demo host. It owns the header and file picker, and renders the published
 * read-only viewer for the file the user chose.
 */
export function App() {
  const [file, setFile] = useState<File | null>(null)

  return (
    <MantineProvider defaultColorScheme="auto">
      <AppShell header={{ height: 44 }} padding={0}>
        <AppShell.Header>
          <Group h="100%" px="md" justify="space-between" wrap="nowrap">
            <Text fw={600} size="sm">
              opencell
            </Text>
            <Group gap="xs">
              <FileButton
                onChange={(next) => {
                  setFile(next)
                }}
                accept=".xlsx,.xls,.xlsb"
              >
                {(props) => (
                  <Button {...props} size="xs" variant="light">
                    Open workbook
                  </Button>
                )}
              </FileButton>
            </Group>
          </Group>
        </AppShell.Header>

        <AppShell.Main>
          <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100dvh - 44px)' }}>
            <div style={{ flex: 1, minHeight: 0 }}>
              <OpencellViewer file={file} />
            </div>
          </div>
        </AppShell.Main>
      </AppShell>
    </MantineProvider>
  )
}
