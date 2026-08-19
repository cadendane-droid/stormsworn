import { defineConfig } from 'vite';

// Deployed to GitHub Pages at https://<user>.github.io/stormsworn/
export default defineConfig({
  base: '/stormsworn/',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600,
  },
  server: {
    port: 5173,
  },
});
