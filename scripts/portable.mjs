import { build } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// Desktop edition: one HTML document, with the same game, fonts, models and
// Turso WASM as the hosted build. No local server or runtime package manager.
const { output } = await build({
  configFile: false, mode: 'portable', base: './', logLevel: 'error', publicDir: false,
  build: {
    target: 'es2022', write: false, assetsInlineLimit: 20_000_000,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});
const html = output.find(entry => entry.fileName === 'index.html');
const js = output.find(entry => entry.type === 'chunk');
const css = output.find(entry => entry.fileName.endsWith('.css'));
if (!html || !js || !css || js.imports.length || !js.code.includes('data:application/wasm;base64,')) {
  throw new Error('The portable build could not embed every dependency.');
}
const logo = `data:image/svg+xml;base64,${(await readFile('public/clover.svg')).toString('base64')}`;
const legal = (await readFile('dist/notices.txt', 'utf8')).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const page = html.source
  .replace(/<link rel="(manifest|apple-touch-icon)"[^>]+>/g, '')
  .replaceAll('./clover.svg', logo)
  .replace(`<link rel="stylesheet" crossorigin href="./${css.fileName}">`, () => `<style>${css.source}</style>`)
  .replace(`<script type="module" crossorigin src="./${js.fileName}"></script>`,
    () => `<script type="module">${js.code.replaceAll(/<\/script/gi, '<\\/script')}</script>`)
  .replace('</body>', () => `<pre hidden id="third-party-notices">${legal}</pre></body>`);
if (page.includes('src="./assets/') || page.includes('href="./assets/')) throw new Error('External asset in portable edition');
await mkdir('portable', { recursive: true });
await writeFile('portable/Harvest Junction.html', page);
