import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1', // this computer only
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:4174', changeOrigin: false } },
    // never serve private files, even locally
    fs: { deny: ['.env', '.env.*', '**/.git/**', '**/data/**', '**/reference/**', '**/screenshots/**'] },
    watch: { ignored: ['**/data/**', '**/reference/**', '**/screenshots/**'] },
  },
  build: { chunkSizeWarningLimit: 1500 },
})
