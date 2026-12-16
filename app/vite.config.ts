import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// BASE lets the app be served from a sub-path (e.g. GitHub Pages: /HungarinGO/)
const base = process.env.BASE ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'HungarinGO – Érettségi gyakorló',
        short_name: 'HungarinGO',
        description: 'Érettségi felkészítő a 2017–2026 közötti hivatalos feladatsorokból: magyar, matek, történelem, angol.',
        lang: 'hu',
        theme_color: '#1a7a49',
        background_color: '#f5f3ee',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        orientation: 'any',
        start_url: base,
        scope: base,
        categories: ['education'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Ismétlés', url: `${base}#/review` },
          { name: 'Feladatsorok', url: `${base}#/archive` },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest,woff2}', 'data/catalog/*.json', 'data/learn/*.json'],
        // pdf.js (1.7 MB) is cached on first use instead of at install
        globIgnores: ['data/pdf/**', 'data/exams/**', 'data/audio/**', 'assets/pdf*'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/pdf[.-]/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'hg-pdfjs', expiration: { maxEntries: 6 } },
          },
          {
            // exam texts and the index can be corrected in a new release: always ask the network first,
            // fall back to the copy saved for offline use (same cache as the "offline download" button)
            urlPattern: ({ url }) => /\/data\/(exams\/|index\.json)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'hg-pdf', networkTimeoutSeconds: 2, expiration: { maxEntries: 3000 } },
          },
          {
            // the official PDFs and recordings never change
            urlPattern: ({ url }) => /\/data\/(pdf|audio)\//.test(url.pathname),
            // Same cache name the "offline download" button fills (screens/Profile.tsx)
            handler: 'CacheFirst',
            options: {
              cacheName: 'hg-pdf',
              expiration: { maxEntries: 3000 },
              // let <audio> seek inside cached mp3s
              rangeRequests: true,
            },
          },
          {
            urlPattern: ({ url }) => /\/data\/(catalog|learn)\//.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'hg-catalog' },
          },
        ],
      },
    }),
  ],
})
