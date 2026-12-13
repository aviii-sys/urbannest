/**
 * Reusable UI pieces: wordmark, site header/footer, property cards,
 * pagination, empty states and the favourite toggle.
 */
import { html, raw, render, icon, qs, initials, priceHtml, typeLabel, toast } from './utils.js';
import { api } from './api.js';
import { getCurrentUser, dashboardPath, logout } from './auth.js';

/** UrbanNest logo mark: a gable roof floating above a "U". */
export const LOGO_MARK = '<svg class="brand__mark" viewBox="0 0 28 28" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11.5 14 4l10 7.5"/><path d="M8.5 13.5v4.75a5.5 5.5 0 0 0 11 0V13.5"/></svg>';

export const brand = (href = '/', { light = false } = {}) => html`
  <a class="brand ${light ? 'brand--light' : ''}" href="${href}" aria-label="UrbanNest home">
    ${raw(LOGO_MARK)}<span class="brand__name">Urban<span>Nest</span></span>
  </a>`;

/* ------------------------------------------------------------------ header */
export async function mountSiteHeader(active = '') {
  const el = qs('#site-header');
  if (!el) return null;
  const user = await getCurrentUser();
  const link = (href, label, key) => html`<a href="${href}" ${raw(active === key ? 'aria-current="page"' : '')}>${label}</a>`;
  const navLinks = html`
    ${link('/properties?listingType=sale', 'Buy', 'buy')}
    ${link('/properties?listingType=rent', 'Rent', 'rent')}
    ${link('/properties', 'All properties', 'all')}
    ${link('/#how-it-works', 'How it works', 'how')}
    ${link('/#about', 'About', 'about')}`;

  const actions = user
    ? html`
      <a class="btn btn-secondary btn-sm" href="${dashboardPath(user.role)}">${icon('layout-dashboard', 'icon-sm')}<span>Dashboard</span></a>
      <span class="avatar" title="Signed in as ${user.name}" aria-label="Signed in as ${user.name}">${initials(user.name)}</span>
      <button class="btn btn-ghost btn-sm" type="button" data-logout>Log out</button>`
    : html`
      <a class="btn btn-ghost btn-sm" href="/login">Log in</a>
      <a class="btn btn-primary btn-sm" href="/register?role=seller">List a property</a>`;

  el.className = 'site-header';
  render(el, html`
    <div class="container site-header__inner">
      ${brand()}
      <nav class="nav" aria-label="Main">${navLinks}</nav>
      <div class="header-actions">${actions}</div>
      <button class="btn btn-ghost btn-icon menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav" data-menu>${icon('menu')}</button>
    </div>
    <div class="mobile-nav" id="mobile-nav" data-mobile-nav>
      <nav aria-label="Main mobile">${navLinks}</nav>
      <div class="mobile-nav__actions">${actions}</div>
    </div>`);

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-logout]')) logout();
    const toggle = e.target.closest('[data-menu]');
    if (toggle) {
      const nav = qs('[data-mobile-nav]', el);
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      render(toggle, icon(open ? 'x' : 'menu'));
    }
  });
  return user;
}

/* ------------------------------------------------------------------ footer */
export function mountSiteFooter() {
  const el = qs('#site-footer');
  if (!el) return;
  el.className = 'site-footer';
  const city = (c) => html`<li><a href="/properties?city=${encodeURIComponent(c)}">${c}</a></li>`;
  render(el, html`
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand">
          ${brand('/', { light: true })}
          <p>A property marketplace for buyers, tenants and owners in six Indian cities. Listings are posted by registered sellers and moderated by the UrbanNest team.</p>
        </div>
        <nav aria-label="Cities"><h2>Cities</h2><ul>${['Dehradun', 'Delhi', 'Bengaluru', 'Mumbai', 'Pune', 'Noida'].map(city)}</ul></nav>
        <nav aria-label="Explore"><h2>Explore</h2><ul>
          <li><a href="/properties?listingType=sale">Properties for sale</a></li>
          <li><a href="/properties?listingType=rent">Properties for rent</a></li>
          <li><a href="/properties?propertyType=plot">Plots and land</a></li>
          <li><a href="/properties?propertyType=commercial">Commercial spaces</a></li>
        </ul></nav>
        <nav aria-label="Company"><h2>Company</h2><ul>
          <li><a href="/#about">About UrbanNest</a></li>
          <li><a href="/#how-it-works">How it works</a></li>
          <li><a href="/register?role=seller">List your property</a></li>
          <li><a href="/login">Log in</a></li>
        </ul></nav>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} UrbanNest · Internship project, for demonstration only</span>
        <span>Map data © OpenStreetMap contributors</span>
      </div>
    </div>`);
}

/* ----------------------------------------------------------- property card */
export function propertySpecs(p) {
  const specs = [typeLabel(p.propertyType)];
  if (p.bedrooms) specs.push(`${p.bedrooms} bd`);
  if (p.bathrooms) specs.push(`${p.bathrooms} ba`);
  specs.push(`${(Number(p.area) || 0).toLocaleString('en-IN')} sq ft`);
  return specs;
}

/**
 * @param p property
 * @param opts.fav  undefined = hide heart, true/false = show heart in that state
 */
export function propertyCard(p, { fav } = {}) {
  const cover = p.images && p.images[0];
  return html`
    <article class="property-card">
      <div class="property-card__media">
        ${cover ? html`<img src="${cover}" alt="" loading="lazy" width="400" height="300">` : html`<div class="img-fallback">${icon('image')}</div>`}
        <span class="property-card__tag">${p.listingType === 'rent' ? 'For rent' : 'For sale'}</span>
        ${fav === undefined ? '' : html`
          <button type="button" class="property-card__fav ${fav ? 'is-active' : ''}" data-fav="${p._id}"
            aria-pressed="${fav ? 'true' : 'false'}" aria-label="${fav ? `Remove ${p.title} from saved` : `Save ${p.title}`}">${icon('heart')}</button>`}
      </div>
      <div class="property-card__body">
        <p class="property-card__price">${priceHtml(p)}</p>
        <h3 class="property-card__title"><a href="/property?id=${p._id}">${p.title}</a></h3>
        <p class="property-card__loc">${p.address}, ${p.city}</p>
        <p class="property-card__specs">${propertySpecs(p).map((s) => html`<span>${s}</span>`)}</p>
      </div>
    </article>`;
}

export const skeletonCards = (n = 6) => raw(Array.from({ length: n }, () =>
  '<div class="skeleton-card" aria-hidden="true"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>').join(''));

/**
 * Empty / error state.
 * @param opts.boxed  draw a bordered surface (for use outside panels)
 * @param opts.error  use the error colouring
 */
export function emptyState({ iconName = 'search', title, text, action, boxed = false, error = false }) {
  return html`
    <div class="empty ${boxed ? 'empty--boxed' : ''} ${error ? 'empty--error' : ''}" ${raw(error ? 'role="alert"' : '')}>
      <span class="empty__icon">${icon(iconName)}</span>
      <h3>${title}</h3>
      ${text ? html`<p>${text}</p>` : ''}
      ${action ? html`<div class="empty__actions">${action}</div>` : ''}
    </div>`;
}

/* -------------------------------------------------------------- pagination */
export function pagination(meta) {
  if (!meta || meta.pages <= 1) return '';
  const { page, pages } = meta;
  const nums = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...nums].sort((a, b) => a - b);
  const items = [];
  sorted.forEach((n, i) => {
    if (i && n - sorted[i - 1] > 1) items.push(html`<span class="gap" aria-hidden="true">…</span>`);
    items.push(html`<button type="button" data-page="${n}" aria-label="Page ${n}" ${raw(n === page ? 'aria-current="page"' : '')}>${n}</button>`);
  });
  return html`
    <nav class="pagination" aria-label="Pagination">
      <button type="button" data-page="${page - 1}" ${raw(page <= 1 ? 'disabled' : '')} aria-label="Previous page">${icon('chevron-left', 'icon-sm')}</button>
      ${items}
      <button type="button" data-page="${page + 1}" ${raw(page >= pages ? 'disabled' : '')} aria-label="Next page">${icon('chevron-right', 'icon-sm')}</button>
    </nav>`;
}

/* -------------------------------------------------------- favourite toggle */
/**
 * Handles clicks on [data-fav] buttons inside root. favSet is a Set of saved
 * property ids (shared with the caller). Guests are sent to the login page.
 */
export function bindFavouriteButtons(root, { user, favSet, onChange } = {}) {
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-fav]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
      return;
    }
    const id = btn.dataset.fav;
    const active = favSet.has(id);
    btn.disabled = true;
    try {
      if (active) {
        await api.del(`/api/favourites/${id}`);
        favSet.delete(id);
        toast('Removed from saved properties.');
      } else {
        await api.post('/api/favourites', { propertyId: id });
        favSet.add(id);
        toast('Saved to your favourites.');
      }
      const now = favSet.has(id);
      btn.classList.toggle('is-active', now);
      btn.setAttribute('aria-pressed', String(now));
      if (onChange) onChange(id, now);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

/** Load saved ids for a buyer (empty set for anyone else). */
export async function loadFavouriteIds(user) {
  if (!user || user.role !== 'buyer') return new Set();
  try {
    const res = await api.get('/api/favourites/ids');
    return new Set(res.data.map(String));
  } catch {
    return new Set();
  }
}

/** fav option for propertyCard based on who is viewing. */
export const favOption = (user, favSet, id) => {
  if (!user) return false; // guests see the heart; clicking leads to login
  if (user.role !== 'buyer') return undefined; // sellers/admins don't save properties
  return favSet.has(String(id));
};
