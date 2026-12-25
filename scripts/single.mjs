// Packs dist/ into one HTML file (rafaels-europe-adventure.html) to pass on or publish.
import { readFileSync, writeFileSync } from 'node:fs';
const read = f => readFileSync(new URL(`../dist/${f}`, import.meta.url));
let html = read('index.html').toString();
const js = html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1], css = html.match(/href="\.\/(assets\/[^"]+\.css)"/)[1];
const style = read(css).toString()
  .replace(/,\s*url\([^)]+\.woff\)\s*format\(["']?woff["']?\)/g, '')
  .replace(/url\((?:\.\/)?([^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${read(`assets/${f}`).toString('base64')})`);
const code = read(js).toString().replace(/<\/script/gi, '<\\/script');
// Icons, manifest and link preview only exist at the public address
html = html.replace(/<!-- web -->[\s\S]*?<!-- \/web -->/, '<link rel="icon" href="data:,">');
html = html.replace(/<script type="module"[^>]*><\/script>\s*/, '').replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${style}</style>`)
  .replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
writeFileSync(new URL('../rafaels-europe-adventure.html', import.meta.url), html);
