import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Gera ícones PWA (Android, iOS, Windows) a partir de public/icon.svg:
//   npx pwa-assets-generator
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#2e7559' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#2e7559' } },
  },
  images: ['public/icon.svg'],
});
