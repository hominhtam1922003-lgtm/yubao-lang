import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Run against the exact artifact Pages will publish to https://yubao.online/.
const distRoot = resolve('dist');
const artifactPath = (url) => resolve(distRoot, url.replace(/^\//, ''));
const html = readFileSync(resolve(distRoot, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="([^\"]*\/assets\/[^\"]+)"/g)].map((match) => match[1]);
assert.ok(assets.length >= 2, 'Production HTML must reference built JS and CSS');
for (const asset of assets) {
  assert.ok(asset.startsWith('/assets/'), `Non-root build asset: ${asset}`);
  assert.ok(existsSync(artifactPath(asset)), `Missing build asset: ${asset}`);
}
assert.ok(!html.includes('/tu-sach-moc-thu/assets/'), 'Custom-domain deployment cannot use the project subpath');
assert.match(html, /rel="manifest"[^>]*href="(?:\/)?manifest\.webmanifest"/);
const manifest = JSON.parse(readFileSync(resolve(distRoot, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.start_url, '/');
assert.equal(manifest.scope, '/');
for (const icon of manifest.icons ?? []) {
  assert.ok(icon.src.startsWith('/') && existsSync(artifactPath(icon.src)), `Missing root PWA icon: ${icon.src}`);
}
const worker = readFileSync(resolve(distRoot, 'sw.js'), 'utf8');
assert.match(worker, /PRECACHE_URLS\s*=\s*\[\s*'\/'\s*,\s*'\/index\.html'\s*,\s*'\/favicon\.svg'\s*,\s*'\/manifest\.webmanifest'\s*,\s*'\/audio-credits\.html'\s*\]/);
assert.ok(existsSync(artifactPath('/audio-credits.html')), 'Missing root audio attribution page');
const entry = assets.find((asset) => /\/index-[^/]+\.js$/.test(asset));
assert.ok(entry, 'Missing production entry script');
const entrySource = readFileSync(artifactPath(entry), 'utf8');
assert.match(entrySource, /serviceWorker\.register\(/, 'Production bundle must register a service worker');
assert.ok(entrySource.includes('/sw.js'), 'Production service worker registration must reference /sw.js');
console.log(`Custom-domain artifact root verified: ${assets.length} built assets, root manifest/scope, service worker and icons.`);
