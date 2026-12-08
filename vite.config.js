import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works on GitHub Pages (/HungerGamesSimulator/) and locally.
// React lives in its own chunk: it rarely changes, so browsers keep it cached between deploys,
// and the app chunk stays under Vite's 500 kB warning.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks: id => (/node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react' : undefined),
      },
    },
  },
});
