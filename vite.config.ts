import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  plugins: [
    react(),
    VitePWA({
      injectRegister: 'script-defer',
      manifest: {
        id: './',
        name: 'Lao Poster & Ad Composer',
        short_name: 'Lao Poster',
        lang: 'lo',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f1f5f9',
        theme_color: '#2563eb',
        icons: [
          { src: 'pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        globPatterns: ['**/*.{html,js,css,woff2,png,svg,ico,webmanifest}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'fontsource-woff2-only',
        Declaration: {
          src(declaration) {
            const source = declaration.source?.input.file?.replaceAll('\\', '/')
            if (source?.includes('/@fontsource/') && declaration.parent?.type === 'atrule' &&
                declaration.parent.name === 'font-face') {
              declaration.value = declaration.value.replace(/,\s*url\([^)]*\.woff["']?\)\s*format\(["']woff["']\)/g, '')
            }
          },
        },
      }],
    },
  },
  build: {
    // Keep the font subsets as separate files so the service worker can precache them.
    assetsInlineLimit: (filePath) => filePath.endsWith('.woff2') ? false : undefined,
  },
})
