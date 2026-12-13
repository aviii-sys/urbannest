/**
 * Property search UI: filters, sorting, active-filter chips, results grid and
 * pagination. Used by the public /properties page and the buyer dashboard.
 * All filtering happens on the server through GET /api/properties.
 */
import { api } from './api.js';
import { html, raw, render, icon, qs, qsa, debounce, PROPERTY_TYPES, formatPriceShort, typeLabel } from './utils.js';
import { propertyCard, skeletonCards, emptyState, pagination, bindFavouriteButtons, favOption } from './components.js';

const SALE_STEPS = [2500000, 5000000, 7500000, 10000000, 15000000, 20000000, 30000000, 50000000, 100000000];
const RENT_STEPS = [10000, 20000, 30000, 50000, 75000, 100000, 150000, 250000];
const ANY_STEPS = [10000, 25000, 50000, 100000, ...SALE_STEPS];

const FILTER_KEYS = ['q', 'city', 'propertyType', 'listingType', 'minPrice', 'maxPrice', 'bedrooms', 'bathrooms', 'sort', 'page'];

const SORT_OPTIONS = [
  ['newest', 'Newest first'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low']
];

function stepsFor(listingType) {
  if (listingType === 'rent') return RENT_STEPS;
  if (listingType === 'sale') return SALE_STEPS;
  return ANY_STEPS;
}

const seg = (name, options, current, label) => html`
  <div class="seg" role="radiogroup" aria-label="${label}">
    ${options.map(([value, label], i) => html`
      <input type="radio" id="${name}-${i}" name="${name}" value="${value}" ${raw((current || '') === value ? 'checked' : '')}>
      <label for="${name}-${i}">${label}</label>`)}
  </div>`;

export function createListing({ root, user, favSet, syncUrl = false, initial = {}, cities = [] }) {
  const state = {};
  FILTER_KEYS.forEach((k) => { state[k] = initial[k] || ''; });
  state.page = Number(state.page) || 1;

  render(root, html`
    <div class="listing-layout">
      <aside class="filters" aria-label="Filters" data-filters>
        <div class="filters__head">
          <h2>Filters</h2>
          <button type="button" class="link-btn small" data-reset>Reset all</button>
          <button type="button" class="btn btn-ghost btn-icon btn-sm filters__close" data-close-filters aria-label="Close filters">${icon('x')}</button>
        </div>
        <form data-filter-form novalidate>
          <div class="field">
            <label class="label" for="f-q">Search</label>
            <div class="input-group">${icon('search')}<input class="input" id="f-q" name="q" type="search" placeholder="Title, locality or city" maxlength="80"></div>
          </div>
          <div class="field"><span class="label">Looking to</span>
            ${seg('listingType', [['', 'Any'], ['sale', 'Buy'], ['rent', 'Rent']], state.listingType, 'Looking to')}
          </div>
          <div class="field">
            <label class="label" for="f-city">City</label>
            <select class="select" id="f-city" name="city">
              <option value="">All cities</option>
              ${cities.map((c) => html`<option value="${c.city}">${c.city} (${c.count})</option>`)}
            </select>
          </div>
          <div class="field">
            <label class="label" for="f-type">Property type</label>
            <select class="select" id="f-type" name="propertyType">
              <option value="">All types</option>
              ${Object.entries(PROPERTY_TYPES).map(([v, t]) => html`<option value="${v}">${t.label}</option>`)}
            </select>
          </div>
          <div class="field"><span class="label">Budget</span>
            <div class="price-range">
              <select class="select" name="minPrice" aria-label="Minimum price"></select>
              <select class="select" name="maxPrice" aria-label="Maximum price"></select>
            </div>
          </div>
          <div class="field"><span class="label">Bedrooms</span>
            ${seg('bedrooms', [['', 'Any'], ['1', '1+'], ['2', '2+'], ['3', '3+'], ['4', '4+']], state.bedrooms, 'Bedrooms')}
          </div>
          <div class="field"><span class="label">Bathrooms</span>
            ${seg('bathrooms', [['', 'Any'], ['1', '1+'], ['2', '2+'], ['3', '3+']], state.bathrooms, 'Bathrooms')}
          </div>
          <div class="filters__actions">
            <button type="button" class="btn btn-primary filters-toggle" data-close-filters>Show results</button>
          </div>
        </form>
      </aside>
      <div class="filters-backdrop" data-backdrop></div>
      <section class="listing-results" aria-live="polite">
        <div class="results-bar">
          <p data-result-count class="results-count">Loading properties…</p>
          <div class="results-bar__right">
            <button type="button" class="btn btn-secondary btn-sm filters-toggle" data-open-filters>${icon('sliders-horizontal', 'icon-sm')} Filters<span class="filters-toggle__count" data-filter-count hidden></span></button>
            <label class="results-sort">
              <span>Sort by</span>
              <select class="select select-sm" id="f-sort" data-sort>
                ${SORT_OPTIONS.map(([v, l]) => html`<option value="${v}">${l}</option>`)}
              </select>
            </label>
          </div>
        </div>
        <div class="active-filters" data-chips></div>
        <div class="property-grid" data-grid></div>
        <div data-pagination></div>
      </section>
    </div>`);

  const form = qs('[data-filter-form]', root);
  const grid = qs('[data-grid]', root);
  const sortSel = qs('[data-sort]', root);
  const filtersEl = qs('[data-filters]', root);
  const backdrop = qs('[data-backdrop]', root);

  // Initial values
  form.q.value = state.q;
  form.city.value = state.city;
  form.propertyType.value = state.propertyType;
  sortSel.value = state.sort || 'newest';
  fillPriceOptions();

  function fillPriceOptions() {
    const steps = stepsFor(state.listingType);
    const opts = (label) => html`<option value="">${label}</option>${steps.map((s) => html`<option value="${s}">${formatPriceShort(s)}</option>`)}`;
    render(form.minPrice, opts('No min'));
    render(form.maxPrice, opts('No max'));
    form.minPrice.value = steps.includes(Number(state.minPrice)) ? state.minPrice : '';
    form.maxPrice.value = steps.includes(Number(state.maxPrice)) ? state.maxPrice : '';
    state.minPrice = form.minPrice.value;
    state.maxPrice = form.maxPrice.value;
  }

  let requestId = 0;
  async function load() {
    const id = ++requestId;
    render(grid, skeletonCards(6));
    qs('[data-pagination]', root).innerHTML = '';
    renderChips();
    if (syncUrl) {
      const params = new URLSearchParams();
      FILTER_KEYS.forEach((k) => { if (state[k] && !(k === 'page' && state[k] === 1) && !(k === 'sort' && state[k] === 'newest')) params.set(k, state[k]); });
      history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}`);
    }
    try {
      const res = await api.get('/api/properties', { ...state, limit: 12 });
      if (id !== requestId) return; // a newer request superseded this one
      const { total } = res.pagination;
      const { page, pages } = res.pagination;
      render(qs('[data-result-count]', root), html`<strong>${total.toLocaleString('en-IN')}</strong> ${total === 1 ? 'property' : 'properties'}${pages > 1 ? html`<span class="muted"> · page ${page} of ${pages}</span>` : ''}`);
      if (!res.data.length) {
        const filtered = Object.keys(CHIP_LABELS).some((k) => state[k]);
        const popular = cities.filter((c) => c.city !== state.city).slice(0, 4);
        grid.classList.add('is-empty');
        render(grid, emptyState({
          iconName: 'search',
          boxed: true,
          title: filtered ? 'No properties match these filters' : 'No properties are listed yet',
          text: filtered ? 'Try a wider budget, fewer bedrooms or a different city. Removing a filter above also works.' : 'Published listings will appear here.',
          action: filtered ? html`
            <button type="button" class="btn btn-secondary btn-sm" data-reset>Clear all filters</button>
            ${popular.map((c) => html`<button type="button" class="btn btn-ghost btn-sm" data-city="${c.city}">Browse ${c.city}</button>`)}` : ''
        }));
        return;
      }
      grid.classList.remove('is-empty');
      render(grid, res.data.map((p) => propertyCard(p, { fav: favOption(user, favSet, p._id) })));
      render(qs('[data-pagination]', root), pagination(res.pagination));
    } catch (err) {
      if (id !== requestId) return;
      grid.classList.add('is-empty');
      render(grid, emptyState({
        iconName: 'circle-alert', error: true, boxed: true,
        title: 'Could not load properties',
        text: `${err.message} Check your connection and try again.`,
        action: html`<button type="button" class="btn btn-secondary btn-sm" data-retry>${icon('refresh-cw', 'icon-sm')} Try again</button>`
      }));
      render(qs('[data-result-count]', root), html`<span class="muted">Results unavailable</span>`);
    }
  }

  const CHIP_LABELS = {
    q: (v) => `“${v}”`,
    city: (v) => v,
    propertyType: (v) => typeLabel(v),
    listingType: (v) => (v === 'rent' ? 'For rent' : 'For sale'),
    minPrice: (v) => `Min ${formatPriceShort(v)}`,
    maxPrice: (v) => `Max ${formatPriceShort(v)}`,
    bedrooms: (v) => `${v}+ bedrooms`,
    bathrooms: (v) => `${v}+ bathrooms`
  };
  function renderChips() {
    const chips = Object.keys(CHIP_LABELS).filter((k) => state[k]).map((k) => html`
      <span class="chip">${CHIP_LABELS[k](state[k])}<button type="button" data-clear="${k}" aria-label="Remove filter ${CHIP_LABELS[k](state[k])}">${icon('x', 'icon-sm')}</button></span>`);
    render(qs('[data-chips]', root), chips);
    const countEl = qs('[data-filter-count]', root);
    countEl.hidden = !chips.length;
    countEl.textContent = chips.length;
  }

  function update(changes, { resetPage = true } = {}) {
    Object.assign(state, changes);
    if (resetPage) state.page = 1;
    load();
  }

  const onText = debounce(() => update({ q: form.q.value.trim() }), 350);
  form.addEventListener('input', (e) => { if (e.target.name === 'q') onText(); });
  form.addEventListener('change', (e) => {
    const { name, value } = e.target;
    if (name === 'q') return;
    if (name === 'listingType') { state.listingType = value; fillPriceOptions(); }
    if (name === 'minPrice' && value && state.maxPrice && Number(value) > Number(state.maxPrice)) form.maxPrice.value = '';
    if (name === 'maxPrice' && value && state.minPrice && Number(value) < Number(state.minPrice)) form.minPrice.value = '';
    update({ [name]: value, minPrice: form.minPrice.value, maxPrice: form.maxPrice.value });
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  sortSel.addEventListener('change', () => update({ sort: sortSel.value }));

  function reset() {
    FILTER_KEYS.forEach((k) => { if (k !== 'sort') state[k] = ''; });
    state.page = 1;
    form.reset();
    qsa('.seg input[value=""]', form).forEach((r) => { r.checked = true; });
    fillPriceOptions();
    load();
  }

  const setDrawer = (open) => {
    filtersEl.classList.toggle('is-open', open);
    backdrop.classList.toggle('is-open', open);
    document.body.classList.toggle('no-scroll', open);
    if (open) qs('[data-close-filters]', filtersEl)?.focus();
  };

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-reset]')) reset();
    if (e.target.closest('[data-retry]')) load();
    const cityBtn = e.target.closest('[data-city]');
    if (cityBtn) {
      form.city.value = [...form.city.options].some((o) => o.value === cityBtn.dataset.city) ? cityBtn.dataset.city : '';
      update({ city: cityBtn.dataset.city });
    }
    const clear = e.target.closest('[data-clear]');
    if (clear) {
      const k = clear.dataset.clear;
      const el = form.elements[k];
      if (el && el.length !== undefined && el[0] && el[0].type === 'radio') qsa(`input[name="${k}"][value=""]`, form).forEach((r) => { r.checked = true; });
      else if (el) el.value = '';
      if (k === 'listingType') { state.listingType = ''; fillPriceOptions(); }
      update({ [k]: '' });
    }
    const pageBtn = e.target.closest('[data-page]');
    if (pageBtn && !pageBtn.disabled) {
      update({ page: Number(pageBtn.dataset.page) }, { resetPage: false });
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (e.target.closest('[data-open-filters]')) setDrawer(true);
    if (e.target.closest('[data-close-filters]') || e.target === backdrop) setDrawer(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && filtersEl.classList.contains('is-open')) setDrawer(false);
  });

  bindFavouriteButtons(root, { user, favSet });
  load();
  return { reload: load };
}
