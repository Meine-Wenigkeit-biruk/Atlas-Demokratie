import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Im Docker-Betrieb liefert nginx die Dateien aus und leitet /api an die API weiter.
// Für die lokale Entwicklung (npm run dev) übernimmt das der Proxy hier.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:8000', changeOrigin: true } },
  },
})
