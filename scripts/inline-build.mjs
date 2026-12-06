// Folds dist-single/ into one self-contained HTML file (no service worker,
// no network): every script and stylesheet is inlined, and Vite already
// turned images, fonts and voice clips into data: URLs in --mode single.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-single';
const htmlPath = join(dir, 'index.html');
if (!existsSync(htmlPath)) {
  console.error('dist-single/index.html not found: run "vite build --mode single" first.');
  process.exit(1);
}
let html = readFileSync(htmlPath, 'utf8');
const read = (href) => readFileSync(join(dir, href.replace(/^\.?\//, '')), 'utf8');

html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_m, href) => `<style>${read(href)}</style>`);
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_m, src) =>
  `<script type="module">${read(src).replace(/<\/script/gi, '<\\/script')}</script>`);
// The PWA manifest and icons are separate files; a single-file build drops them.
html = html.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n?\s*/g, '');
html = html.replace(/<link rel="modulepreload"[^>]*>\n?\s*/g, '');
html = html.replace(/(<link rel="icon"[^>]*href=")([^"]+\.svg)"/, (_m, pre, href) =>
  `${pre}data:image/svg+xml;base64,${Buffer.from(read(href)).toString('base64')}"`);

const out = join(dir, 'ten-dollars-sixteen-years.html');
writeFileSync(out, html);
console.log(`wrote ${out} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MiB)`);
