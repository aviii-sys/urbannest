import { api } from '../api.js';
import {
  html, render, icon, qs, statusBadge, formatVisitDate, formatTime, formatDate, timeAgo, priceHtml, toast,
  confirmDialog, formDialog, debounce, typeLabel, REPORT_REASONS
} from '../utils.js';
import { requireRole } from '../auth.js';
import { emptyState, pagination } from '../components.js';
import { createDashboard, viewHead, statCard, statusTabs, statusList } from '../dashboard.js';
import { mountProfileView } from './profile.js';

const user = await requireRole('admin');

async function refreshCounts() {
  try {
    const { data } = await api.get('/api/admin/stats');
    dash.setCount('reports', data.reports.pending);
    return data;
  } catch { return null; }
}

const ACTIVITY_ICONS = { user: 'user', property: 'building-2', booking: 'calendar', report: 'flag' };

/* ---------------------------------------------------------------- overview */
async function overview(view, _params, stale) {
  const s = await refreshCounts();
  if (stale()) return;
  if (!s) throw new Error('Could not load statistics.');

  render(view, html`
    ${viewHead('Platform overview', 'All figures are calculated live from the database.')}
    <div class="stats stats--6">
      ${statCard('Registered users', s.users.total, 'users', s.users.suspended ? html`<span class="warn">${s.users.suspended} suspended</span>` : 'None suspended')}
      ${statCard('Buyers', s.users.buyers, 'search')}
      ${statCard('Sellers', s.users.sellers, 'key-round')}
      ${statCard('Properties', s.properties.total, 'building-2', `${s.properties.active} active · ${s.properties.inactive} unpublished`)}
      ${statCard('Bookings', s.bookings.total, 'calendar', `${s.bookings.pending || 0} pending`)}
      ${statCard('Pending reports', s.reports.pending, 'flag', s.reports.pending ? html`<a href="#/reports/pending">Review now</a>` : 'Nothing to review')}
    </div>
    <div class="grid-2">
      <section class="panel">
        <div class="panel__head"><h2>Recent activity</h2></div>
        ${s.recentActivity.length ? html`<ul class="activity">${s.recentActivity.map((a) => html`
          <li><span class="activity__icon">${icon(ACTIVITY_ICONS[a.type] || 'activity')}</span>
            <div><strong>${a.actor}</strong> ${a.text}<time datetime="${a.date}">${timeAgo(a.date)}</time></div></li>`)}</ul>`
          : html`<div class="panel__body">${emptyState({ iconName: 'activity', title: 'No activity yet' })}</div>`}
      </section>
      <div class="stack">
        ${statusList('Fraud reports', [['pending', 'Pending review', s.reports.pending], ['resolved', 'Resolved', s.reports.resolved], ['dismissed', 'Dismissed', s.reports.dismissed]], '#/reports')}
        ${statusList('Listings', [['active', 'Active', s.properties.active], ['inactive', 'Unpublished', s.properties.inactive], ['removed', 'Removed', s.properties.removed]], '#/properties')}
        ${statusList('Bookings', [['pending', 'Pending', s.bookings.pending], ['accepted', 'Accepted', s.bookings.accepted], ['completed', 'Completed', s.bookings.completed], ['rejected', 'Rejected', s.bookings.rejected], ['cancelled', 'Cancelled', s.bookings.cancelled]], '#/bookings')}
      </div>
    </div>`);
}

/** Generic paginated table view with toolbar filters. */
function tableView(view, { title, subtitle, endpoint, filters, columns, row, emptyText, onAction }) {
  const state = { page: 1 };
  filters.forEach((f) => { state[f.name] = f.initial || ''; });

  render(view, html`
    ${viewHead(title, subtitle)}
    <section class="panel">
      <div class="toolbar">
        ${filters.map((f) => (f.type === 'search'
          ? html`<div class="input-group">${icon('search')}<input class="input" type="search" name="${f.name}" placeholder="${f.placeholder}" aria-label="${f.placeholder}"></div>`
          : html`<select class="select" name="${f.name}" aria-label="${f.label}">${f.options.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>`))}
        <span class="toolbar__spacer"></span>
        <span class="muted small" data-total></span>
      </div>
      <div data-body><div class="loading-line">Loading…</div></div>
    </section>
    <div data-pages></div>`);
  filters.forEach((f) => { if (f.initial) qs(`[name="${f.name}"]`, view).value = f.initial; });

  const body = qs('[data-body]', view);
  async function load() {
    try {
      const res = await api.get(endpoint, { ...state, limit: 15 });
      qs('[data-total]', view).textContent = `${res.pagination.total} result${res.pagination.total === 1 ? '' : 's'}`;
      render(body, res.data.length
        ? html`<div class="table-wrap"><table class="table"><thead><tr>${columns.map((c) => html`<th>${c}</th>`)}</tr></thead><tbody>${res.data.map(row)}</tbody></table></div>`
        : html`<div class="panel__body">${emptyState({ iconName: 'search', title: 'Nothing found', text: emptyText })}</div>`);
      render(qs('[data-pages]', view), pagination(res.pagination));
    } catch (err) {
      render(body, html`<div class="panel__body">${emptyState({ iconName: 'circle-alert', title: 'Could not load data', text: err.message })}</div>`);
    }
  }
  const onSearch = debounce(load, 300);
  view.addEventListener('input', (e) => { if (e.target.type === 'search') { state[e.target.name] = e.target.value.trim(); state.page = 1; onSearch(); } });
  view.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') { state[e.target.name] = e.target.value; state.page = 1; load(); } });
  view.addEventListener('click', (e) => {
    const pg = e.target.closest('[data-page]');
    if (pg && !pg.disabled) { state.page = Number(pg.dataset.page); load(); }
    if (onAction) onAction(e, load);
  });
  load();
}

/* ------------------------------------------------------------------- users */
function users(view) {
  tableView(view, {
    title: 'Users',
    subtitle: 'Buyers, sellers and administrators registered on UrbanNest.',
    endpoint: '/api/admin/users',
    filters: [
      { name: 'q', type: 'search', placeholder: 'Search name or email' },
      { name: 'role', label: 'Role', options: [['', 'All roles'], ['buyer', 'Buyers'], ['seller', 'Sellers'], ['admin', 'Admins']] },
      { name: 'status', label: 'Status', options: [['', 'All statuses'], ['active', 'Active'], ['suspended', 'Suspended']] }
    ],
    columns: ['User', 'Role', 'Phone', 'Activity', 'Joined', 'Status', ''],
    emptyText: 'No users match these filters.',
    row: (u) => html`<tr>
      <td><div class="cell-main">${u.name}</div><div class="cell-sub">${u.email}</div></td>
      <td><span class="badge">${u.role[0].toUpperCase() + u.role.slice(1)}</span></td>
      <td class="cell-sub">${u.phone ? `+91 ${u.phone}` : '—'}</td>
      <td class="cell-sub">${u.role === 'seller' ? `${u.propertyCount} listings` : u.role === 'buyer' ? `${u.bookingCount} bookings` : '—'}</td>
      <td class="cell-sub">${formatDate(u.createdAt)}</td>
      <td>${statusBadge(u.status)}</td>
      <td><div class="actions">${u.role === 'admin' ? '' : u.status === 'active'
        ? html`<button type="button" class="btn btn-danger-outline btn-sm" data-user="${u._id}" data-name="${u.name}" data-next="suspended">${icon('user-x', 'icon-sm')} Suspend</button>`
        : html`<button type="button" class="btn btn-secondary btn-sm" data-user="${u._id}" data-name="${u.name}" data-next="active">${icon('user-check', 'icon-sm')} Reactivate</button>`}</div></td>
    </tr>`,
    onAction: async (e, reload) => {
      const btn = e.target.closest('[data-user]');
      if (!btn) return;
      const suspend = btn.dataset.next === 'suspended';
      const ok = await confirmDialog({
        title: suspend ? `Suspend ${btn.dataset.name}?` : `Reactivate ${btn.dataset.name}?`,
        message: suspend
          ? 'They will be logged out immediately and cannot log in. A suspended seller’s listings are hidden from the public.'
          : 'They will be able to log in again and their listings become visible.',
        confirmText: suspend ? 'Suspend user' : 'Reactivate user',
        danger: suspend
      });
      if (!ok) return;
      try {
        const r = await api.patch(`/api/admin/users/${btn.dataset.user}/status`, { status: btn.dataset.next });
        toast(r.message);
        reload();
      } catch (err) { toast(err.message, 'error'); }
    }
  });
}

/* -------------------------------------------------------------- properties */
function properties(view, params = []) {
  tableView(view, {
    title: 'Properties',
    subtitle: 'Every listing on the platform, including unpublished and removed ones.',
    endpoint: '/api/admin/properties',
    filters: [
      { name: 'q', type: 'search', placeholder: 'Search title, city or address' },
      { name: 'status', label: 'Status', initial: ['active', 'inactive', 'removed'].includes(params[0]) ? params[0] : '', options: [['', 'All statuses'], ['active', 'Active'], ['inactive', 'Unpublished'], ['removed', 'Removed']] }
    ],
    columns: ['Property', 'Seller', 'Price', 'Status', 'Reports', 'Listed', ''],
    emptyText: 'No properties match these filters.',
    row: (p) => html`<tr>
      <td><div class="cell-property">
        ${p.images[0] ? html`<img class="thumb" src="${p.images[0]}" alt="" loading="lazy">` : html`<div class="thumb"></div>`}
        <div><div class="cell-main">${p.title}</div><div class="cell-sub">${typeLabel(p.propertyType)} · ${p.city}</div></div></div></td>
      <td><div>${p.seller ? p.seller.name : '—'}</div>${p.seller && p.seller.status === 'suspended' ? html`<span class="badge badge-red">Suspended</span>` : html`<div class="cell-sub">${p.seller ? p.seller.email : ''}</div>`}</td>
      <td>${priceHtml(p)}</td>
      <td>${statusBadge(p.status)}</td>
      <td>${p.pendingReports ? html`<a class="badge badge-amber" href="#/reports">${p.pendingReports} pending</a>` : html`<span class="cell-sub">—</span>`}</td>
      <td class="cell-sub">${formatDate(p.createdAt)}</td>
      <td><div class="actions">
        <a class="btn btn-ghost btn-sm btn-icon" href="/property?id=${p._id}" title="View listing" aria-label="View listing">${icon('eye')}</a>
        ${p.status === 'removed'
          ? html`<button type="button" class="btn btn-secondary btn-sm" data-prop="${p._id}" data-title="${p.title}" data-next="active">${icon('undo-2', 'icon-sm')} Restore</button>`
          : html`<button type="button" class="btn btn-danger-outline btn-sm" data-prop="${p._id}" data-title="${p.title}" data-next="removed">${icon('trash-2', 'icon-sm')} Remove</button>`}
      </div></td>
    </tr>`,
    onAction: async (e, reload) => {
      const btn = e.target.closest('[data-prop]');
      if (!btn) return;
      const remove = btn.dataset.next === 'removed';
      const ok = await confirmDialog({
        title: remove ? 'Remove this listing?' : 'Restore this listing?',
        message: remove
          ? `“${btn.dataset.title}” will be hidden from the public and the seller will not be able to republish it. Open visit requests will be cancelled.`
          : `“${btn.dataset.title}” will be visible to buyers again.`,
        confirmText: remove ? 'Remove listing' : 'Restore listing',
        danger: remove
      });
      if (!ok) return;
      try {
        const r = await api.patch(`/api/admin/properties/${btn.dataset.prop}/status`, { status: btn.dataset.next });
        toast(r.message);
        reload();
      } catch (err) { toast(err.message, 'error'); }
    }
  });
}

/* ----------------------------------------------------------------- reports */
async function reports(view, params, stale) {
  const status = params[0] === undefined ? 'pending' : params[0] === 'all' ? '' : params[0];
  const [res, stats] = await Promise.all([api.get('/api/admin/reports', { status, limit: 50 }), refreshCounts()]);
  if (stale()) return;
  const c = stats ? stats.reports : {};

  render(view, html`
    ${viewHead('Fraud reports', 'Listings reported by buyers. Resolve a report to take action, or dismiss it if the listing is genuine.')}
    <section class="panel">
      ${statusTabs([['pending', 'Pending', c.pending], ['resolved', 'Resolved', c.resolved], ['dismissed', 'Dismissed', c.dismissed], ['all', 'All', c.total]], params[0] || 'pending')}
      ${res.data.length ? html`<ul class="list">${res.data.map((r) => {
        const p = r.property;
        return html`
          <li class="list-item">
            ${p && p.images && p.images[0] ? html`<img class="thumb" src="${p.images[0]}" alt="">` : ''}
            <div class="list-item__main">
              <div class="list-item__title">${p ? html`<a href="/property?id=${p._id}" target="_blank" rel="noopener">${p.title}</a>` : 'Deleted listing'}
                ${p && p.status !== 'active' ? html` ${statusBadge(p.status)}` : ''}</div>
              <div class="list-item__meta">
                <span>${icon('flag')}${REPORT_REASONS[r.reason] || r.reason}</span>
                <span>${icon('user')}Reported by ${r.reporter ? r.reporter.name : 'deleted user'}</span>
                ${p && p.seller ? html`<span>${icon('key-round')}Seller: ${p.seller.name}${p.seller.status === 'suspended' ? ' (suspended)' : ''}</span>` : ''}
                <span>${timeAgo(r.createdAt)}</span>
              </div>
              ${r.description ? html`<div class="note">${r.description}</div>` : ''}
              ${r.status !== 'pending' ? html`<div class="note"><strong>${r.status === 'resolved' ? 'Resolved' : 'Dismissed'}${r.reviewedBy ? ` by ${r.reviewedBy.name}` : ''}${r.reviewedAt ? ` on ${formatDate(r.reviewedAt)}` : ''}.</strong> ${r.adminNotes || ''}</div>` : ''}
            </div>
            <div class="list-item__aside">
              ${statusBadge(r.status)}
              ${r.status === 'pending' ? html`
                <button type="button" class="btn btn-primary btn-sm" data-review="${r._id}" data-decision="resolved" data-can-remove="${p && p.status !== 'removed' ? '1' : ''}">Resolve</button>
                <button type="button" class="btn btn-secondary btn-sm" data-review="${r._id}" data-decision="dismissed">Dismiss</button>` : ''}
            </div>
          </li>`;
      })}</ul>` : html`<div class="panel__body">${emptyState({ iconName: 'shield-check', title: status === 'pending' ? 'No pending reports' : 'No reports here', text: status === 'pending' ? 'All reports have been reviewed.' : '' })}</div>`}
    </section>`);

  view.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) location.hash = `#/reports/${tab.dataset.tab}`;
    const btn = e.target.closest('[data-review]');
    if (!btn) return;
    const resolve = btn.dataset.decision === 'resolved';
    formDialog({
      title: resolve ? 'Resolve report' : 'Dismiss report',
      submitText: resolve ? 'Resolve report' : 'Dismiss report',
      body: html`
        ${resolve && btn.dataset.canRemove ? html`<label class="checkbox modal__intro"><input type="checkbox" name="removeListing" checked> Remove the listing from UrbanNest</label>` : ''}
        <div class="field">
          <label class="label" for="adminNotes">Notes <span class="opt">(visible to the reporter)</span></label>
          <textarea class="textarea" id="adminNotes" name="adminNotes" maxlength="1000" rows="4" placeholder="${resolve ? 'What action was taken?' : 'Why is the listing considered genuine?'}"></textarea>
        </div>`,
      onSubmit: async (data) => {
        const r = await api.patch(`/api/admin/reports/${btn.dataset.review}`, { status: btn.dataset.decision, adminNotes: data.adminNotes, removeListing: !!data.removeListing });
        toast(r.message);
        dash.refresh();
      }
    });
  });
}

/* ---------------------------------------------------------------- bookings */
function bookings(view, params = []) {
  tableView(view, {
    title: 'Bookings',
    subtitle: 'All visit requests made on the platform.',
    endpoint: '/api/admin/bookings',
    filters: [{ name: 'status', label: 'Status', initial: ['pending', 'accepted', 'completed', 'rejected', 'cancelled'].includes(params[0]) ? params[0] : '', options: [['', 'All statuses'], ['pending', 'Pending'], ['accepted', 'Accepted'], ['completed', 'Completed'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']] }],
    columns: ['Property', 'Buyer', 'Seller', 'Visit', 'Status', 'Requested'],
    emptyText: 'No bookings match this filter.',
    row: (b) => html`<tr>
      <td><div class="cell-main">${b.property ? b.property.title : 'Deleted listing'}</div><div class="cell-sub">${b.property ? b.property.city : ''}</div></td>
      <td><div>${b.buyer ? b.buyer.name : '—'}</div><div class="cell-sub">${b.buyer ? b.buyer.email : ''}</div></td>
      <td><div>${b.seller ? b.seller.name : '—'}</div><div class="cell-sub">${b.seller ? b.seller.email : ''}</div></td>
      <td><div>${formatVisitDate(b.visitDate)}</div><div class="cell-sub">${formatTime(b.visitTime)}</div></td>
      <td>${statusBadge(b.status)}</td>
      <td class="cell-sub">${timeAgo(b.createdAt)}</td>
    </tr>`
  });
}

const dash = createDashboard({
  user,
  roleLabel: 'Administrator',
  defaultRoute: 'overview',
  nav: [
    { route: 'overview', label: 'Overview', icon: 'layout-dashboard' },
    { route: 'users', label: 'Users', icon: 'users' },
    { route: 'properties', label: 'Properties', icon: 'building-2' },
    { route: 'reports', label: 'Fraud reports', icon: 'shield-alert', countKey: 'reports' },
    { route: 'bookings', label: 'Bookings', icon: 'calendar' },
    { sep: true },
    { route: 'profile', label: 'Profile', icon: 'user' },
    { href: '/', label: 'Back to website', icon: 'house' }
  ],
  routes: {
    overview,
    users,
    properties,
    reports,
    bookings,
    profile: (view) => mountProfileView(view, user)
  }
});
refreshCounts();
