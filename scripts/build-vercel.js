/**
 * Copies only runtime vendor assets (Leaflet and Fontsource variable fonts) into
 * public/vendor/ during Vercel builds. Avoiding .d.ts / .ts files keeps Vercel's
 * Express builder from scanning TypeScript declaration stubs inside public/.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const VENDOR = path.join(ROOT, 'public', 'vendor');

function copyDir(src, dest, filter) {
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true, filter });
}

function copyFont(pkgDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(pkgDir)) {
    if (entry.endsWith('.css')) {
      fs.copyFileSync(path.join(pkgDir, entry), path.join(destDir, entry));
    }
  }
  copyDir(path.join(pkgDir, 'files'), path.join(destDir, 'files'));
}

fs.rmSync(VENDOR, { recursive: true, force: true });

copyDir(
  path.join(ROOT, 'node_modules', 'leaflet', 'dist'),
  path.join(VENDOR, 'leaflet'),
  (src) => {
    const base = path.basename(src);
    return !base.endsWith('.map') && !base.includes('leaflet-src');
  }
);

copyFont(path.join(ROOT, 'node_modules', '@fontsource-variable', 'inter'), path.join(VENDOR, 'fonts', 'inter'));
copyFont(path.join(ROOT, 'node_modules', '@fontsource-variable', 'source-serif-4'), path.join(VENDOR, 'fonts', 'source-serif-4'));

console.log('[build:vercel] Copied vendor assets to public/vendor/');
