import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// npm run demo: builds the app of the landing page in docs/demo.
export default defineConfig({
  root: __dirname,
  base: './',
  publicDir: false,
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, '../src'), 'react-router-dom': path.resolve(__dirname, 'router.ts') } },
  build: { outDir: '../docs/demo', emptyOutDir: true, target: 'es2022' },
});
