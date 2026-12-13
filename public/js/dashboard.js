/**
 * Dashboard shell shared by the buyer, seller and admin dashboards:
 * sidebar navigation, mobile drawer and a small hash-based router
 * (#/route/param1/param2).
 */
import { html, render, icon, qs, qsa, initials } from './utils.js';
import { brand, emptyState } from './components.js';
import { logout } from './auth.js';

export function createDashboard({ user, roleLabel, nav, routes, defaultRoute }) {
  const app = qs('#app');
  render(app, html`
    <a class="skip-link" href="#view">Skip to content</a>
    <div class="dash">
      <aside class="sidebar" id="dash-sidebar" data-sidebar aria-label="Dashboard navigation">
        <div class="sidebar__head">
          ${brand('/')}
          <button type="button" class="btn btn-ghost btn-icon btn-sm sidebar__close" data-close-sidebar aria-label="Close navigation">${icon('x')}</button>
        </div>
        <p class="sidebar__role">${roleLabel}</p>
        <nav class="side-nav" aria-label="Dashboard">
          ${nav.map((item) => item.sep
            ? html`<div class="side-nav__sep" role="separator"></div>`
            : html`<a href="${item.href || `#/${item.route}`}" data-route="${item.route || ''}" data-also="${(item.also || []).join(' ')}">${icon(item.icon)}<span>${item.label}</span>${item.countKey ? html`<span class="count" data-count="${item.countKey}" hidden></span>` : ''}</a>`)}
        </nav>
        <div class="sidebar__foot">
          <span class="avatar">${initials(user.name)}</span>
          <div class="sidebar__user"><strong>${user.name}</strong><span>${user.email}</span></div>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" data-logout aria-label="Log out" title="Log out">${icon('log-out')}</button>
        </div>
      </aside>
      <div class="sidebar-backdrop" data-backdrop></div>
      <div class="dash-main">
        <div class="dash-topbar">
          <button type="button" class="btn btn-ghost btn-icon" data-open-sidebar aria-label="Open navigation" aria-controls="dash-sidebar">${icon('menu')}</button>
          ${brand('/')}
          <span class="dash-topbar__role">${roleLabel}</span>
        </div>
        <main class="dash-content" id="view" tabindex="-1"></main>
      </div>
    </div>`);

  let view = qs('#view');
  const sidebar = qs('[data-sidebar]');
  const backdrop = qs('[data-backdrop]');
  const setSidebar = (open) => {
    sidebar.classList.toggle('is-open', open);
    backdrop.classList.toggle('is-open', open);
    document.body.classList.toggle('no-scroll', open);
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sidebar.classList.contains('is-open')) setSidebar(false); });

  app.addEventListener('click', (e) => {
    if (e.target.closest('[data-logout]')) logout();
    if (e.target.closest('[data-open-sidebar]')) setSidebar(true);
    if (e.target === backdrop || e.target.closest('.side-nav a') || e.target.closest('[data-close-sidebar]')) setSidebar(false);
    if (e.target.closest('[data-view-retry]')) route();
  });

  let renderId = 0;
  async function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const name = routes[parts[0]] ? parts[0] : defaultRoute;
    qsa('.side-nav a[data-route]').forEach((a) => a.classList.toggle('is-active', a.dataset.route === name || a.dataset.also.split(' ').includes(name)));
    const id = ++renderId;
    // A fresh element per route, so event listeners added by a view never pile up.
    const fresh = view.cloneNode(false);
    view.replaceWith(fresh);
    view = fresh;
    view.innerHTML = '<div class="loading-line">Loading…</div>';
    window.scrollTo(0, 0);
    try {
      const target = view;
      await routes[name](target, parts.slice(1), () => id !== renderId);
    } catch (err) {
      if (id !== renderId) return;
      if (err.status === 401) { location.replace(`/login?next=${encodeURIComponent(location.pathname + location.hash)}`); return; }
      render(view, emptyState({
        iconName: 'circle-alert', error: true, boxed: true,
        title: 'This page could not be loaded',
        text: err.message,
        action: html`<button type="button" class="btn btn-secondary btn-sm" data-view-retry>${icon('refresh-cw', 'icon-sm')} Try again</button>`
      }));
    }
  }

  window.addEventListener('hashchange', route);
  Promise.resolve().then(route); // after the caller has stored the returned controller

  return {
    setCount(key, n) {
      const el = qs(`[data-count="${key}"]`);
      if (!el) return;
      el.hidden = !n;
      el.textContent = n > 99 ? '99+' : String(n);
    },
    refresh: route
  };
}

/** Page header used at the top of each dashboard view. */
export const viewHead = (title, subtitle, actions = '') => html`
  <div class="view-head">
    <div><h1>${title}</h1>${subtitle ? html`<p>${subtitle}</p>` : ''}</div>
    ${actions ? html`<div class="view-head__actions">${actions}</div>` : ''}
  </div>`;

/**
 * Neutral stat card: label, number, optional one-line context.
 * iconName is accepted for API compatibility but not drawn; numbers carry the card.
 */
// eslint-disable-next-line no-unused-vars
export const statCard = (label, value, iconName, meta = '') => html`
  <div class="stat">
    <div class="stat__label">${label}</div>
    <div class="stat__value">${value}</div>
    ${meta ? html`<div class="stat__meta">${meta}</div>` : ''}
  </div>`;

const STATUS_TONE = {
  pending: 'amber', accepted: 'green', active: 'green', completed: 'blue', resolved: 'green',
  rejected: 'red', removed: 'red', cancelled: 'grey', dismissed: 'grey', inactive: 'grey'
};

/**
 * Compact status breakdown: each row links to the matching filtered view.
 * rows: [[statusKey, label, count]]
 */
export const statusList = (title, rows, hrefBase) => {
  const total = rows.reduce((sum, r) => sum + (r[2] || 0), 0);
  return html`
    <section class="panel">
      <div class="panel__head"><h2>${title}</h2><span class="muted small">${total} total</span></div>
      <ul class="status-list">
        ${rows.map(([key, label, n]) => html`
          <li><a href="${hrefBase}/${key}">
            <span class="status-dot status-dot--${STATUS_TONE[key] || 'grey'}" aria-hidden="true"></span>
            <span class="status-list__label">${label}</span>
            <strong class="status-list__num">${n || 0}</strong>
            ${icon('chevron-right', 'icon-sm')}
          </a></li>`)}
      </ul>
    </section>`;
};

/** Tabs for status filters. tabs: [[value, label, count?]] */
export const statusTabs = (tabs, current) => html`
  <div class="tabs" role="tablist">
    ${tabs.map(([value, label, count]) => html`
      <button type="button" role="tab" data-tab="${value}" aria-selected="${value === current ? 'true' : 'false'}">${label}${count !== undefined ? html` <span class="count">${count}</span>` : ''}</button>`)}
  </div>`;
