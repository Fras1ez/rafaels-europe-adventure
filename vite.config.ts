import { defineConfig } from 'vite';

// Relative paths, so the game runs under any address.
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'safari16',
    minify: mode !== 'single',
    // The single-file version carries the faces inside
    assetsInlineLimit: file => (mode === 'single' ? file.endsWith('.webp') : undefined),
    chunkSizeWarningLimit: 1500,
  },
}));
