import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'node:path'
import fs from 'node:fs'

/** The demo is a single file, so the logo has to travel inside it. */
const inlineLogo = {
  name: 'inline-logo',
  transform(code: string) {
    if (!code.includes('/logo-emblem.png')) return
    const data = fs.readFileSync(path.resolve(import.meta.dirname, 'public/logo-emblem.png')).toString('base64')
    return code.replaceAll('"/logo-emblem.png"', `"data:image/png;base64,${data}"`)
  },
}

export default defineConfig(({ mode }) => {
  // `npm run demo`: one self-contained HTML file with made-up data, to send for review
  const demo = mode === 'demo'
  return {
    define: { 'import.meta.env.VITE_DEMO': JSON.stringify(demo) },
    // never bake real settings into a file that gets sent around
    envDir: demo ? (false as const) : undefined,
    publicDir: demo ? (false as const) : 'public',
    build: demo ? { outDir: 'demo-dist' } : {},
    plugins: [
      demo && inlineLogo,
      // keep a shared demo link out of search results
      demo && { name: 'noindex', transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } }] },
      react(),
      tailwindcss(),
      demo && viteSingleFile(),
      VitePWA({
        disable: demo,
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'logo-emblem.png', 'logo-lockup.png'],
        manifest: {
          name: 'Parent Advocacy Alliance',
          short_name: 'PAA',
          description:
            'Nationwide resources, advocacy tools, and support for families facing mental health, basic needs, and substance use challenges.',
          theme_color: '#1A1614',
          background_color: '#F5F1EA',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/resources.*/i,
              // Network first: what you see depends on whether you're signed in; cache is the offline fallback
              handler: 'NetworkFirst',
              options: { cacheName: 'resource-cache', expiration: { maxEntries: 200, maxAgeSeconds: 86400 } },
            },
            {
              urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/crisis_resources.*/i,
              handler: 'CacheFirst',
              options: { cacheName: 'crisis-cache', expiration: { maxEntries: 50, maxAgeSeconds: 604800 } },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
  }
})
