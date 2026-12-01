import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' + HashRouter: funciona en GitHub Pages con cualquier nombre de repo
// y sin necesidad de 404.html.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2020', sourcemap: false, chunkSizeWarningLimit: 600 },
});
