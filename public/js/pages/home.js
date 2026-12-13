import { api, toQuery } from '../api.js';
import { html, render, icon, qs, qsa, PROPERTY_TYPES, formatPriceShort } from '../utils.js';
import { mountSiteHeader, mountSiteFooter, propertyCard, skeletonCards, emptyState, bindFavouriteButtons, loadFavouriteIds, favOption } from '../components.js';

const BUDGETS = {
  sale: [2500000, 5000000, 10000000, 20000000, 50000000],
  rent: [15000, 25000, 50000, 100000, 200000]
};
let listingType = 'sale';

function fillBudget() {
  render(qs('#hero-budget'), html`<option value="">Any budget</option>${BUDGETS[listingType].map((b) => html`<option value="${b}">Up to ${formatPriceShort(b)}</option>`)}`);
}

function bindSearch() {
  const form = qs('#hero-search');
  fillBudget();
  qsa('input[name="listingType"]', form).forEach((radio) => radio.addEventListener('change', () => {
    listingType = radio.value;
    fillBudget();
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    location.href = `/properties${toQuery({
      listingType,
      q: form.q.value.trim(),
      propertyType: form.propertyType.value,
      maxPrice: form.maxPrice.value
    })}`;
  });
}

async function loadSummary() {
  try {
    const { data } = await api.get('/api/properties/summary');
    qs('[data-stat="total"]').textContent = data.total.toLocaleString('en-IN');
    qs('[data-stat="cities"]').textContent = data.cities.length;
    qs('[data-stat="sellers"]').textContent = data.sellers;
    qs('#hero-stats').classList.add('is-loaded');

    const typeCounts = Object.fromEntries(data.types.map((t) => [t.type, t.count]));
    render(qs('#type-grid'), Object.entries(PROPERTY_TYPES).map(([key, t]) => html`
      <a class="type-tile" href="/properties?propertyType=${key}">
        ${icon(t.icon, 'icon-lg')}
        <strong>${t.plural}</strong>
        <span>${typeCounts[key] || 0} listing${typeCounts[key] === 1 ? '' : 's'}</span>
      </a>`));

    render(qs('#city-grid'), data.cities.length
      ? data.cities.map((c) => html`
        <a class="city-tile" href="/properties?city=${encodeURIComponent(c.city)}">
          <span class="city-tile__media">${c.cover ? html`<img src="${c.cover}" alt="" loading="lazy" width="400" height="300">` : html`<span class="img-fallback">${icon('image')}</span>`}</span>
          <strong>${c.city}</strong>
          <span>${c.state} · ${c.count} listing${c.count === 1 ? '' : 's'}</span>
        </a>`)
      : emptyState({ iconName: 'map-pin', title: 'No cities yet', text: 'Cities appear here once sellers publish listings.', boxed: true }));
  } catch (err) {
    render(qs('#city-grid'), emptyState({ iconName: 'circle-alert', title: 'Could not load cities', text: err.message, error: true, boxed: true }));
  }
}

async function loadFeatured(user) {
  const grid = qs('#featured-grid');
  render(grid, skeletonCards(6));
  try {
    const favSet = await loadFavouriteIds(user);
    let { data } = await api.get('/api/properties', { featured: 'true', limit: 6 });
    if (data.length < 3) ({ data } = await api.get('/api/properties', { limit: 6 }));
    if (!data.length) {
      render(grid, emptyState({ iconName: 'house', title: 'No properties listed yet', text: 'Published listings will appear here.', boxed: true }));
      return;
    }
    render(grid, data.map((p) => propertyCard(p, { fav: favOption(user, favSet, p._id) })));
    bindFavouriteButtons(grid, { user, favSet });
  } catch (err) {
    render(grid, emptyState({
      iconName: 'circle-alert', title: 'Could not load properties', text: err.message, error: true, boxed: true,
      action: html`<button class="btn btn-secondary btn-sm" type="button" data-retry>Try again</button>`
    }));
    qs('[data-retry]', grid)?.addEventListener('click', () => loadFeatured(user), { once: true });
  }
}

(async function init() {
  mountSiteFooter();
  bindSearch();
  const user = await mountSiteHeader();
  loadSummary();
  loadFeatured(user);
})();
