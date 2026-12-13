/**
 * Leaflet + OpenStreetMap helpers (no API key required).
 * Leaflet is loaded as a classic script (/vendor/leaflet/leaflet.js) on the
 * pages that need maps and exposes the global `L`.
 */
import { html, render, icon } from './utils.js';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const INDIA_CENTER = [22.5, 79];

export const CITY_CENTERS = {
  dehradun: [30.3165, 78.0322],
  delhi: [28.6139, 77.2090],
  'new delhi': [28.6139, 77.2090],
  noida: [28.5355, 77.3910],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  mumbai: [19.0760, 72.8777],
  pune: [18.5204, 73.8567],
  gurugram: [28.4595, 77.0266],
  hyderabad: [17.3850, 78.4867],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639]
};

/** True only for real, in-range coordinates (0,0 is treated as missing). */
export function validCoords(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  return lat !== null && lat !== '' && lng !== null && lng !== '' &&
    Number.isFinite(a) && Number.isFinite(b) && a >= -90 && a <= 90 && b >= -180 && b <= 180 && !(a === 0 && b === 0);
}

const leafletReady = () => typeof window.L !== 'undefined';

function baseMap(el, center, zoom, options = {}) {
  const map = window.L.map(el, { scrollWheelZoom: false, ...options }).setView(center, zoom);
  window.L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
  return map;
}

function showUnavailable(el, message) {
  el.classList.add('map-empty');
  render(el, html`<div>${icon('map')}<p>${message}</p></div>`);
}

/** Read-only map with a single marker (property detail page). */
export function showLocationMap(el, { latitude, longitude, label }) {
  if (!leafletReady()) return showUnavailable(el, 'The map could not be loaded.');
  if (!validCoords(latitude, longitude)) return showUnavailable(el, 'The seller has not provided an exact map location for this property.');
  const pos = [Number(latitude), Number(longitude)];
  const map = baseMap(el, pos, 15);
  const marker = window.L.marker(pos, { title: label, alt: label }).addTo(map);
  const popup = document.createElement('div');
  popup.textContent = label; // textContent: never interpreted as HTML
  marker.bindPopup(popup);
  return map;
}

/**
 * Interactive picker for sellers: click the map or drag the marker to set
 * the location. onChange({ latitude, longitude }) is called on every change.
 */
export function createLocationPicker(el, { latitude, longitude, onChange }) {
  if (!leafletReady()) {
    showUnavailable(el, 'The map could not be loaded. You can still type the coordinates below.');
    return { setPosition() {}, centerOnCity() {}, clear() {} };
  }
  const has = validCoords(latitude, longitude);
  const map = baseMap(el, has ? [Number(latitude), Number(longitude)] : INDIA_CENTER, has ? 15 : 5);
  let marker = null;

  function place(lat, lng, { pan = false, notify = true } = {}) {
    const pos = [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
    if (!marker) {
      marker = window.L.marker(pos, { draggable: true, autoPan: true }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        place(p.lat, p.lng);
      });
    } else marker.setLatLng(pos);
    if (pan) map.setView(pos, Math.max(map.getZoom(), 14));
    if (notify && onChange) onChange({ latitude: pos[0], longitude: pos[1] });
  }

  if (has) place(Number(latitude), Number(longitude), { notify: false });
  map.on('click', (e) => place(e.latlng.lat, e.latlng.lng));
  setTimeout(() => map.invalidateSize(), 150);

  return {
    setPosition(lat, lng) {
      if (validCoords(lat, lng)) place(Number(lat), Number(lng), { pan: true, notify: false });
    },
    centerOnCity(city) {
      const c = CITY_CENTERS[String(city || '').trim().toLowerCase()];
      if (c && !marker) map.setView(c, 12);
    },
    clear() {
      if (marker) { map.removeLayer(marker); marker = null; }
    },
    invalidate() { map.invalidateSize(); }
  };
}
