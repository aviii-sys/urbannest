/**
 * Copies vendor assets (Leaflet and Fontsource variable fonts) into public/vendor/
 * during Vercel builds because Vercel's CDN serves public/** directly and ignores
 * express.static() routes.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const VENDOR = path.join(ROOT, 'public', 'vendor');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

fs.rmSync(VENDOR, { recursive: true, force: true });
copyDir(path.join(ROOT, 'node_modules', 'leaflet', 'dist'), path.join(VENDOR, 'leaflet'));
copyDir(path.join(ROOT, 'node_modules', '@fontsource-variable', 'inter'), path.join(VENDOR, 'fonts', 'inter'));
copyDir(path.join(ROOT, 'node_modules', '@fontsource-variable', 'source-serif-4'), path.join(VENDOR, 'fonts', 'source-serif-4'));

console.log('[build:vercel] Copied vendor assets to public/vendor/');
