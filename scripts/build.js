/**
 * Builds everything into dist/:
 *   wohnung-3d.js             the card for Home Assistant
 *   preview.html              preview with sample data, opens with a double click
 *   wohnung-3d-package.zip    card, theme, dashboard and instructions
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';
import { build } from 'vite';

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const read = (name) => readFile(path(name), 'utf8');
const { version } = JSON.parse(await read('package.json'));
const BANNER = `/* Wohnung 3D ${version}, Home Assistant card. Font: TeX Gyre Adventor (GUST Font License). */\n`;

/** Bundles an entry file and everything it imports into one script. */
async function bundle(entry) {
  const [result] = await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      write: false,
      target: 'es2022',
      lib: { entry: path(entry), formats: ['iife'], name: 'home3Dashboard' },
    },
  });
  return result.output[0].code;
}

const card = BANNER + (await bundle('src/index.js'));

// inside HTML, "</script" in the code would end the script too early
const previewScript = (await bundle('preview/main.js')).replaceAll('</script', '<\\/script');
const preview = (await read('preview/index.html')).replace(
  '<script type="module" src="./main.js"></script>',
  () => `<script>${previewScript}</script>`,
);

const packageFiles = {
  'config/www/wohnung-3d/wohnung-3d.js': card,
  'config/themes/wohnung-nacht.yaml': await read('homeassistant/themes/wohnung-nacht.yaml'),
  'dashboard.yaml': await read('homeassistant/dashboard.yaml'),
  'tablet-night.yaml': await read('homeassistant/tablet-night.yaml'),
  'check-connections.txt': await read('homeassistant/check-connections.txt'),
  'install.md': await read('docs/install.md'),
  'options.md': await read('docs/options.md'),
};
const zip = zipSync(
  Object.fromEntries(Object.entries(packageFiles).map(([name, text]) => [name, strToU8(text)])),
);

await mkdir(path('dist'), { recursive: true });
await writeFile(path('dist/wohnung-3d.js'), card);
await writeFile(path('dist/preview.html'), preview);
await writeFile(path('dist/wohnung-3d-package.zip'), zip);
console.log(`dist/ ready: card ${Math.round(card.length / 1024)} kB, version ${version}`);
