import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// base './' + HashRouter => funziona su qualsiasi hosting statico (GitHub Pages incluso)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // supabase-js da solo pesa ~400 kB: l'avviso di default (500 kB) scatterebbe sempre
  build: { chunkSizeWarningLimit: 800 },
})
