import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:3000' } },
  // Va en un solo archivo a propósito: el service worker lo descarga entero para trabajar sin conexión.
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    react(),
    VitePWA({
      // La versión nueva se usa la próxima vez que se abre la aplicación: nunca recarga mientras se trabaja.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: 'Aula Ajedrez',
        short_name: 'Aula Ajedrez',
        description: 'Estudios de ajedrez organizados en carpetas, también sin conexión.',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        background_color: '#F5F6F3',
        theme_color: '#1E6B52',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
