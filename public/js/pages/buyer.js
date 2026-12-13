import { api } from '../api.js';
import {
  html, render, icon, qs, statusBadge, formatVisitDate, formatTime, formatDate, timeAgo, priceHtml,
  toast, confirmDialog, todayStr, REPORT_REASONS
} from '../utils.js';
import { requireRole } from '../auth.js';
import { propertyCard, emptyState, bindFavouriteButtons } from '../components.js';
import { createListing } from '../listing.js';
import { createDashboard, viewHead, statCard, statusTabs } from '../dashboard.js';
import { mountProfileView } from './profile.js';

const user = await requireRole('buyer');
let favSet = new Set();

async function refreshCounts() {
  try {
    const { data } = await api.get('/api/users/me/dashboard');
    dash.setCount('saved', data.savedProperties);
    dash.setCount('bookings', data.bookings.pending || 0);
    return data;
  } catch { return null; }
}

async function loadFavSet() {
  const res = await api.get('/api/favourites/ids');
  favSet = new Set(res.data.map(String));
}

/* ---------------------------------------------------------------- overview */
async function overview(view, _params, stale) {
  const [data, favs] = await Promise.all([refreshCounts(), api.get('/api/favourites')]);
  if (stale() || !data) return;
  const b = data.bookings;
  const saved = favs.data.filter((f) => f.property && f.property.available).slice(0, 3);

  render(view, html`
    ${viewHead(`Welcome back, ${user.name.split(' ')[0]}`, 'Your saved properties, visit requests and reports at a glance.',
      html`<a class="btn btn-primary" href="#/browse">${icon('search')} Browse properties</a>`)}
    <div class="stats">
      ${statCard('Saved properties', data.savedProperties, 'heart')}
      ${statCard('Upcoming visits', data.upcomingVisits.length, 'calendar-clock', html`${b.accepted || 0} confirmed · ${b.pending || 0} awaiting reply`)}
      ${statCard('Visits completed', b.completed || 0, 'calendar-check', `${b.total} requests in total`)}
      ${statCard('Reports filed', data.reportsFiled, 'flag')}
    </div>
    <div class="grid-2">
      <section class="panel">
        <div class="panel__head"><h2>Upcoming visits</h2><a class="link-btn small" href="#/bookings">All bookings ${icon('arrow-right', 'icon-sm')}</a></div>
        <div class="panel__body--flush">
          ${data.upcomingVisits.length
            ? html`<ul class="list">${data.upcomingVisits.map((v) => html`
                <li class="list-item">
                  ${v.property && v.property.images && v.property.images[0] ? html`<img class="thumb" src="${v.property.images[0]}" alt="">` : ''}
                  <div class="list-item__main">
                    <div class="list-item__title">${v.property ? html`<a href="/property?id=${v.property._id}">${v.property.title}</a>` : 'Listing no longer available'}</div>
                    <div class="list-item__meta"><span>${icon('calendar')}${formatVisitDate(v.visitDate)}</span><span>${icon('clock')}${formatTime(v.visitTime)}</span></div>
                  </div>
                  <div class="list-item__aside">${statusBadge(v.status)}</div>
                </li>`)}</ul>`
            : html`<div class="panel__body">${emptyState({ iconName: 'calendar', title: 'No upcoming visits', text: 'Open a property and choose “Request a visit” to schedule one.' })}</div>`}
        </div>
      </section>
      <section class="panel">
        <div class="panel__head"><h2>Recently saved</h2><a class="link-btn small" href="#/saved">View all ${icon('arrow-right', 'icon-sm')}</a></div>
        <div class="panel__body--flush">
          ${saved.length
            ? html`<ul class="list">${saved.map((f) => html`
                <li class="list-item">
                  ${f.property.images[0] ? html`<img class="thumb" src="${f.property.images[0]}" alt="">` : ''}
                  <div class="list-item__main">
                    <div class="list-item__title"><a href="/property?id=${f.property._id}">${f.property.title}</a></div>
                    <div class="list-item__meta"><span>${priceHtml(f.property)}</span><span>${icon('map-pin')}${f.property.city}</span></div>
                  </div>
                </li>`)}</ul>`
            : html`<div class="panel__body">${emptyState({ iconName: 'heart', title: 'Nothing saved yet', text: 'Tap the heart on any listing to save it here.' })}</div>`}
        </div>
      </section>
    </div>`);
}

/* ------------------------------------------------------------------ browse */
async function browse(view, _params, stale) {
  const [summary] = await Promise.all([api.get('/api/properties/summary'), loadFavSet()]);
  if (stale()) return;
  render(view, html`${viewHead('Browse properties', 'Search published listings by location, budget and size.')}<div data-listing></div>`);
  createListing({ root: qs('[data-listing]', view), user, favSet, cities: summary.data.cities });
  qs('[data-listing]', view).addEventListener('click', (e) => { if (e.target.closest('[data-fav]')) setTimeout(refreshCounts, 400); });
}

/* ------------------------------------------------------------------- saved */
async function saved(view, _params, stale) {
  const res = await api.get('/api/favourites');
  if (stale()) return;
  favSet = new Set(res.data.map((f) => String(f.property ? f.property._id : '')));
  const available = res.data.filter((f) => f.property && f.property.available);
  const unavailable = res.data.filter((f) => !f.property || !f.property.available);

  render(view, html`
    ${viewHead('Saved properties', `${res.data.length} saved ${res.data.length === 1 ? 'property' : 'properties'}`)}
    ${available.length
      ? html`<div class="property-grid" data-saved>${available.map((f) => propertyCard(f.property, { fav: true }))}</div>`
      : emptyState({ iconName: 'heart', title: 'You have not saved any properties', text: 'Save listings while browsing to compare them later.', action: html`<a class="btn btn-primary" href="#/browse">Browse properties</a>` })}
    ${unavailable.length ? html`
      <section class="panel panel--spaced">
        <div class="panel__head"><h2>No longer available</h2></div>
        <ul class="list">${unavailable.map((f) => html`
          <li class="list-item">
            <div class="list-item__main">
              <div class="list-item__title">${f.property ? f.property.title : 'Deleted listing'}</div>
              <div class="list-item__meta"><span>This listing has been unpublished or removed, or the seller's account is inactive.</span></div>
            </div>
            <div class="list-item__aside"><button type="button" class="btn btn-secondary btn-sm" data-unsave="${f.property ? f.property._id : ''}">Remove</button></div>
          </li>`)}</ul>
      </section>` : ''}`);

  const grid = qs('[data-saved]', view);
  if (grid) {
    bindFavouriteButtons(grid, {
      user,
      favSet,
      onChange: (id, now) => {
        if (!now) {
          const card = grid.querySelector(`[data-fav="${CSS.escape(id)}"]`).closest('.property-card');
          card.remove();
          refreshCounts();
          if (!grid.children.length) dash.refresh();
        }
      }
    });
  }
  view.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-unsave]');
    if (!btn || !btn.dataset.unsave) return;
    try {
      await api.del(`/api/favourites/${btn.dataset.unsave}`);
      btn.closest('li').remove();
      toast('Removed from saved properties.');
      refreshCounts();
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ---------------------------------------------------------------- bookings */
const BOOKING_TABS = [['', 'All'], ['pending', 'Pending'], ['accepted', 'Accepted'], ['completed', 'Completed'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']];

async function bookings(view, params, stale) {
  const status = params[0] || '';
  const res = await api.get('/api/bookings/mine');
  if (stale()) return;
  const all = res.data;
  const counts = all.reduce((acc, b) => ({ ...acc, [b.status]: (acc[b.status] || 0) + 1 }), {});
  const items = status ? all.filter((b) => b.status === status) : all;
  const today = todayStr();

  render(view, html`
    ${viewHead('My bookings', 'Visit requests you have sent to sellers.')}
    <section class="panel">
      ${statusTabs(BOOKING_TABS.map(([v, l]) => [v, l, v ? counts[v] || 0 : all.length]), status)}
      ${items.length ? html`<ul class="list">${items.map((b) => {
        const p = b.property;
        const canCancel = ['pending', 'accepted'].includes(b.status) && new Date(b.visitDate).toISOString().slice(0, 10) >= today;
        return html`
          <li class="list-item">
            ${p && p.images && p.images[0] ? html`<img class="thumb" src="${p.images[0]}" alt="">` : ''}
            <div class="list-item__main">
              <div class="list-item__title">${p ? html`<a href="/property?id=${p._id}">${p.title}</a>` : 'Listing deleted by the seller'}</div>
              <div class="list-item__meta">
                <span>${icon('calendar')}${formatVisitDate(b.visitDate)}</span>
                <span>${icon('clock')}${formatTime(b.visitTime)}</span>
                ${p ? html`<span>${icon('map-pin')}${p.city}</span>` : ''}
                ${b.seller ? html`<span>${icon('user')}${b.seller.name}</span>` : ''}
                ${b.seller && b.seller.phone ? html`<span>${icon('phone')}+91 ${b.seller.phone}</span>` : ''}
                <span>Requested ${timeAgo(b.createdAt)}</span>
              </div>
              ${b.message ? html`<div class="note"><strong>Your message:</strong> ${b.message}</div>` : ''}
              ${b.sellerNote ? html`<div class="note"><strong>Seller’s note:</strong> ${b.sellerNote}</div>` : ''}
            </div>
            <div class="list-item__aside">
              ${statusBadge(b.status)}
              ${canCancel ? html`<button type="button" class="btn btn-danger-outline btn-sm" data-cancel="${b._id}">Cancel</button>` : ''}
            </div>
          </li>`;
      })}</ul>` : html`<div class="panel__body">${emptyState({ iconName: 'calendar', title: status ? `No ${status} bookings` : 'No visit requests yet', text: 'Open any property page to request a site visit.' })}</div>`}
    </section>`);

  view.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) location.hash = `#/bookings${tab.dataset.tab ? `/${tab.dataset.tab}` : ''}`;
    const cancel = e.target.closest('[data-cancel]');
    if (cancel) {
      const ok = await confirmDialog({ title: 'Cancel this visit?', message: 'The seller will see that you cancelled. You can send a new request later.', confirmText: 'Cancel visit', danger: true });
      if (!ok) return;
      try {
        await api.patch(`/api/bookings/${cancel.dataset.cancel}/cancel`);
        toast('Visit request cancelled.');
        refreshCounts();
        dash.refresh();
      } catch (err) { toast(err.message, 'error'); }
    }
  });
}

/* ----------------------------------------------------------------- reports */
async function reports(view, _params, stale) {
  const res = await api.get('/api/reports/mine');
  if (stale()) return;
  render(view, html`
    ${viewHead('My reports', 'Listings you have reported to the UrbanNest team, and the outcome of each review.')}
    <section class="panel">
      ${res.data.length ? html`<ul class="list">${res.data.map((r) => html`
        <li class="list-item">
          <div class="list-item__main">
            <div class="list-item__title">${r.property ? (r.property.status === 'active' ? html`<a href="/property?id=${r.property._id}">${r.property.title}</a>` : r.property.title) : 'Deleted listing'}</div>
            <div class="list-item__meta"><span>${icon('flag')}${REPORT_REASONS[r.reason] || r.reason}</span><span>Reported ${formatDate(r.createdAt)}</span>
              ${r.property && r.property.status === 'removed' ? html`<span>Listing removed</span>` : ''}</div>
            ${r.description ? html`<div class="note">${r.description}</div>` : ''}
            ${r.adminNotes ? html`<div class="note"><strong>UrbanNest team:</strong> ${r.adminNotes}</div>` : ''}
          </div>
          <div class="list-item__aside">${statusBadge(r.status, r.status === 'pending' ? 'Under review' : undefined)}</div>
        </li>`)}</ul>` : html`<div class="panel__body">${emptyState({ iconName: 'shield-check', title: 'No reports filed', text: 'If a listing looks suspicious, use “Report this listing” on its page.' })}</div>`}
    </section>`);
}

const dash = createDashboard({
  user,
  roleLabel: 'Buyer account',
  defaultRoute: 'overview',
  nav: [
    { route: 'overview', label: 'Overview', icon: 'layout-dashboard' },
    { route: 'browse', label: 'Browse properties', icon: 'search' },
    { route: 'saved', label: 'Saved properties', icon: 'heart', countKey: 'saved' },
    { route: 'bookings', label: 'My bookings', icon: 'calendar', countKey: 'bookings' },
    { route: 'reports', label: 'My reports', icon: 'flag' },
    { sep: true },
    { route: 'profile', label: 'Profile', icon: 'user' },
    { href: '/', label: 'Back to website', icon: 'house' }
  ],
  routes: {
    overview,
    browse,
    saved,
    bookings,
    reports,
    profile: (view) => mountProfileView(view, user)
  }
});
refreshCounts();
