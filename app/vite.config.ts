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
        description: 'Gyakorolj valódi érettségi feladatokkal: magyar, matek, történelem, angol – közép- és emelt szint.',
        lang: 'hu',
        theme_color: '#3e63dd',
        background_color: '#f6f7fb',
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
          { name: 'Gyakorlás', url: `${base}#/review` },
          { name: 'Archívum', url: `${base}#/archive` },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest}', 'data/index.json'],
        globIgnores: ['data/pdf/**', 'data/exams/**', 'data/audio/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/data\/(pdf|exams|audio)\//.test(url.pathname),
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
            urlPattern: ({ url }) => url.pathname.endsWith('/data/index.json'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'hg-index' },
          },
        ],
      },
    }),
  ],
})
