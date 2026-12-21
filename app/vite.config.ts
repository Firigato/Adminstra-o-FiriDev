import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // fontes sempre como arquivo: a política de segurança do site não aceita fonte embutida (data:)
  build: { assetsInlineLimit: (arquivo) => (arquivo.endsWith('.woff2') ? false : undefined) },
})
