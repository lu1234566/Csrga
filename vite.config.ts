import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, '.') } },
  server: {
    // AI Studio can disable HMR; never copy private input paths into the build.
    proxy:process.env.VITE_FIREBASE_LOCAL_TEST==='true' ? {'/api/institutional':'http://127.0.0.1:5002'} : undefined,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
