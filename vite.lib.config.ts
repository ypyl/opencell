import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const runtime = [
  'react',
  'react-dom',
  'react/jsx-runtime',
  '@mantine/core',
  '@mantine/charts',
  '@mantine/hooks',
  '@tanstack/react-virtual',
  'recharts',
]

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: ['src/index.ts', 'src/styles.css'],
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'styles',
    },
    rollupOptions: {
      external: (id) => runtime.some((pkg) => id === pkg || id.startsWith(`${pkg}/`)),
    },
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: true,
  },
})
