import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built page loads from file:// inside Electron
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 4000, target: 'chrome130' },
  server: { port: 5173, strictPort: true },
});
