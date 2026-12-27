import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // my sketches in screenshots/ are not part of the app
  optimizeDeps: { entries: ['index.html'] },
  server: {
    host: '127.0.0.1', // this computer only
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { '/api': { target: `http://127.0.0.1:${process.env.PORT ?? 4174}`, changeOrigin: false } },
    // never serve private files, even locally
    fs: { deny: ['.env', '.env.*', '**/.git/**', '**/data/**', '**/reference/**', '**/screenshots/**'] },
    watch: { ignored: ['**/data/**', '**/reference/**', '**/screenshots/**'] },
  },
  build: { chunkSizeWarningLimit: 1600 },
})
