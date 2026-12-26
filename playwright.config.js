import { defineConfig } from '@playwright/test';

/**
 * Two projects:
 *   behaviour  checks what the card does (npm run test:browser)
 *   visual     compares pictures of two versions (npm run compare)
 */
export default defineConfig({
  testDir: 'tests/browser',
  outputDir: 'test-results',
  timeout: 90_000,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
    timezoneId: 'Europe/Zurich',
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      // draws WebGL without a graphics card, so pictures are the same everywhere
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  projects: [
    { name: 'behaviour', testMatch: 'behaviour/*.spec.js' },
    {
      name: 'visual',
      testMatch: 'visual/*.spec.js',
      snapshotPathTemplate: 'test-results-baseline/{arg}{ext}',
    },
  ],
});
