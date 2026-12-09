import react from '@vitejs/plugin-react'

import path from 'path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'rn-devlens-shared': path.resolve(__dirname, '../shared/src'),
    },
  },
  build: {
    outDir: 'dist',
  },
  server: {
    port: 8767,
    strictPort: true,
  },
})
