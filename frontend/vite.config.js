import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export default defineConfig({
  // Read VITE_* variables from the shared root .env file.
  envDir: rootDir,
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'https://porsecommerce.onrender.com',
    },
  },
})
