import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GMTK_TARGET picks the build target. The published site lives under /DnD-GM-Toolkit/ on GitHub Pages;
// the Windows program serves the same bundle from the root.
const target = process.env.GMTK_TARGET ?? 'pages';
if (target !== 'pages' && target !== 'local') {
  throw new Error(`GMTK_TARGET must be "pages" or "local", got "${target}"`);
}

export default defineConfig({
  base: target === 'pages' ? '/DnD-GM-Toolkit/' : '/',
  plugins: [react()],
  build: { outDir: target === 'pages' ? 'dist' : 'dist-local' },
});
