/**
 * Builds public/images/icons.svg, a small SVG sprite containing only the
 * Lucide outline icons the UI uses (Lucide is ISC licensed).
 *
 *   npm run build:icons
 *
 * Usage in HTML:  <svg class="icon"><use href="/images/icons.svg#i-house"></use></svg>
 */
const fs = require('fs');
const path = require('path');

const ICONS = [
  'house', 'building-2', 'building', 'map-pin', 'search', 'heart', 'bed-double', 'bath', 'ruler', 'calendar',
  'clock', 'flag', 'user', 'users', 'log-out', 'layout-dashboard', 'list', 'plus', 'pencil', 'trash-2', 'eye',
  'eye-off', 'check', 'x', 'chevron-left', 'chevron-right', 'chevron-down', 'menu', 'shield-check', 'shield-alert',
  'calendar-check', 'calendar-clock', 'image', 'upload', 'phone', 'mail', 'store', 'land-plot', 'tree-palm',
  'door-open', 'briefcase', 'key-round', 'tag', 'sliders-horizontal', 'arrow-right', 'arrow-up-right',
  'circle-check', 'circle-alert', 'info', 'activity', 'user-x', 'user-check', 'external-link', 'handshake',
  'badge-check', 'lock', 'map', 'scaling', 'inbox', 'circle-x', 'message-square', 'undo-2', 'locate-fixed', 'rotate-ccw',
  'link', 'images', 'arrow-left', 'layout-grid', 'refresh-cw'
];

const dir = path.join(__dirname, '..', 'node_modules', 'lucide-static', 'icons');
const symbols = ICONS.map((name) => {
  const svg = fs.readFileSync(path.join(dir, `${name}.svg`), 'utf8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*\n\s*/g, '');
  return `<symbol id="i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`;
});

const out = `<svg xmlns="http://www.w3.org/2000/svg"><!-- Lucide icons, ISC License, https://lucide.dev -->${symbols.join('')}</svg>\n`;
fs.writeFileSync(path.join(__dirname, '..', 'public', 'images', 'icons.svg'), out);
console.log(`[icons] Wrote ${ICONS.length} icons to public/images/icons.svg`);
