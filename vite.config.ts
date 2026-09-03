import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // El backend permite CORS para 5173 por defecto (ver CLAUDE.md).
    port: 5173,
    strictPort: true,
    proxy: {
      // Alternativa al CORS: proxear /api al backend en desarrollo.
      // Se usa solo si VITE_API_BASE_URL apunta a "/api".
      '/api': {
        target: process.env.VITE_BACKEND_ORIGIN ?? 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
