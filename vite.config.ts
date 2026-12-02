import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { PORTALS } from './src/config/portalPolicy';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  server: { host: 'localhost', port: 5173, strictPort: true, allowedHosts: PORTALS.map(portal => `${portal}.localhost`) },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
    assetsInlineLimit: 4096,
    manifest: true,
    chunkSizeWarningLimit: 500,
    // Vite 8 / Rolldown. Automatic shared chunks preserve dependency order;
    // lazy route boundaries and lazy exports keep heavy feature code off login.
    rolldownOptions: { output: {
      entryFileNames: 'assets/[name]-[hash].js',
      chunkFileNames: 'assets/[name]-[hash].js',
      assetFileNames: 'assets/[name]-[hash][extname]',
      codeSplitting: true,
    } },
  },
});
