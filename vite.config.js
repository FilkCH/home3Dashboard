import { defineConfig } from 'vite';

/** Development server for the preview. The files for Home Assistant are made by scripts/build.js */
export default defineConfig({
  root: 'preview',
  server: { fs: { allow: ['..'] } },
});
