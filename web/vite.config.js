import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // Ícones em public/, gerados de public/icon.svg com `npx pwa-assets-generator`
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        name: 'Fisioterapia - Prontuário',
        short_name: 'Fisioterapia',
        description: 'Ficha clínica e prontuário de pacientes de fisioterapia',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f5f7f6',
        theme_color: '#2e7559',
      },
      workbox: {
        // Guarda apenas o "casco" do app (HTML/JS/CSS/ícones).
        // Nenhuma chamada ao Supabase é armazenada: dados de pacientes
        // nunca ficam em cache no aparelho.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
