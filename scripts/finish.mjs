import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const notices = ['Harvest Junction — bundled software and typefaces', ''];
const licenses = new Map();
// These workspace-level licenses are not included in the individual crate archives.
notices.push(await readFile('scripts/workspace-licenses.txt', 'utf8'));
async function credit(name, dir, id) {
  notices.push(`${name} — ${id}`);
  const files = await readdir(dir);
  for (const file of files.filter(f => /^(licen[sc]e|copying|copyright|notice)([.-].*)?$/i.test(f))) {
    const source = join(dir, file);
    const text = await readFile(source, 'utf8').catch(error => {
      if (error.code !== 'EISDIR') throw error;
      return '';
    });
    if (!text.trim()) continue;
    const normalized = text.trim().replaceAll('\r\n', '\n');
    licenses.set(normalized, [...(licenses.get(normalized) ?? []), `${name} (${file})`]);
  }
}

const manifest = JSON.parse(await readFile('package.json', 'utf8'));
for (const [pkg, version] of Object.entries(manifest.dependencies)) {
  const folder = join('node_modules', pkg);
  const info = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'));
  await credit(`${pkg} ${version}`, folder, info.license);
}
const meta = JSON.parse(execFileSync('cargo', ['metadata', '--locked', '--offline', '--format-version=1',
  '--filter-platform=wasm32-unknown-unknown'], { encoding: 'utf8', maxBuffer: 16_000_000 }));
for (const pkg of meta.packages.filter(p => p.source)) {
  await credit(`${pkg.name} ${pkg.version}`, dirname(pkg.manifest_path),
    `${pkg.license ?? 'See upstream'} • https://crates.io/crates/${pkg.name}/${pkg.version}`);
}
for (const [text, names] of licenses) notices.push('', names.join(', '), '', text);
await writeFile('dist/notices.txt', notices.join('\n'));

const files = ['index.html', 'clover.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'manifest.webmanifest', ...(await readdir('dist/assets')).map(name => `assets/${name}`)];
const template = await readFile('scripts/offline.js', 'utf8');
const version = createHash('sha256').update(template);
for (const file of files) version.update(file).update(await readFile(join('dist', file)));
await writeFile('dist/sw.js', template.replace('/*ASSETS*/[]', JSON.stringify(files))
  .replace('__BUILD__', version.digest('hex').slice(0, 14)));
