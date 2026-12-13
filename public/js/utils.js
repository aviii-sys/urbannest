/**
 * Shared frontend helpers: safe HTML templating, formatting (Indian rupees,
 * dates), toasts, dialogs and form-error display.
 */

/* ---------------------------------------------------------------------------
 * Safe HTML templating (XSS protection)
 * Every value interpolated with html`...` is HTML-escaped unless it was
 * produced by html`` itself or wrapped with raw(). This means data from the
 * API (titles, names, descriptions) can never inject markup or scripts.
 * ------------------------------------------------------------------------- */
class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const renderValue = (v) => {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof SafeHtml) return v.value;
  if (Array.isArray(v)) return v.map(renderValue).join('');
  return escapeHtml(v);
};

export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => { out += s + (i < values.length ? renderValue(values[i]) : ''); });
  return new SafeHtml(out);
}

/** Mark a trusted, already-safe string as HTML. Never pass user data to this. */
export const raw = (s) => new SafeHtml(String(s));

/** Render a SafeHtml template into an element. */
export function render(el, template) {
  el.innerHTML = renderValue(template);
}

/* ---------------------------------------------------------------------------
 * DOM helpers
 * ------------------------------------------------------------------------- */
export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

export function icon(name, cls = '') {
  return raw(`<svg class="icon ${cls}" aria-hidden="true"><use href="/images/icons.svg#i-${name}"></use></svg>`);
}

export function debounce(fn, ms = 300) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export function setLoading(button, loading) {
  if (!button) return;
  button.disabled = loading;
  button.classList.toggle('is-loading', loading);
}

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase() || 'U';

/** Replace broken images with a neutral placeholder (CSP forbids inline onerror). */
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img.tagName !== 'IMG' || img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = '1';
  const ph = document.createElement('div');
  ph.className = 'img-fallback';
  ph.innerHTML = '<svg class="icon" aria-hidden="true"><use href="/images/icons.svg#i-image"></use></svg>';
  img.replaceWith(ph);
}, true);

/* ---------------------------------------------------------------------------
 * Formatting
 * ------------------------------------------------------------------------- */
const trim2 = (n) => Number(n.toFixed(2)).toString();

/** 12500000 -> "₹1.25 Cr", 4800000 -> "₹48 L", 18000 -> "₹18,000" */
export function formatPriceShort(price) {
  const n = Number(price) || 0;
  if (n >= 1e7) return `₹${trim2(n / 1e7)} Cr`;
  if (n >= 1e5) return `₹${trim2(n / 1e5)} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}

/** Full Indian grouping: 120000 -> "₹1,20,000" */
export const formatINR = (n) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;

/** Price with rent suffix, as a SafeHtml fragment. */
export function priceHtml(p) {
  return p.listingType === 'rent'
    ? html`${formatPriceShort(p.price)}<small> /month</small>`
    : html`${formatPriceShort(p.price)}`;
}

export function formatDate(d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', opts);
}

/** Visit dates are stored as UTC midnight: format them in UTC so the day never shifts. */
export const formatVisitDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "16:30" -> "4:30 PM" */
export function formatTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function timeAgo(d) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} hr ago`;
  const days = Math.round(h / 24); if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatDate(d);
}

export const formatArea = (a) => `${(Number(a) || 0).toLocaleString('en-IN')} sq ft`;

/** Today's date (local) as YYYY-MM-DD, for date inputs. */
export function todayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ---------------------------------------------------------------------------
 * Labels
 * ------------------------------------------------------------------------- */
export const PROPERTY_TYPES = {
  apartment: { label: 'Apartment', plural: 'Apartments', icon: 'building-2' },
  'independent-house': { label: 'Independent House', plural: 'Independent Houses', icon: 'house' },
  villa: { label: 'Villa', plural: 'Villas', icon: 'tree-palm' },
  plot: { label: 'Plot', plural: 'Plots', icon: 'land-plot' },
  commercial: { label: 'Commercial', plural: 'Commercial', icon: 'briefcase' },
  studio: { label: 'Studio', plural: 'Studios', icon: 'door-open' }
};
export const typeLabel = (t) => (PROPERTY_TYPES[t] ? PROPERTY_TYPES[t].label : t);

export const REPORT_REASONS = {
  'fake-listing': 'Fake listing',
  'incorrect-price': 'Incorrect or unrealistic price',
  'misleading-information': 'Misleading photos or information',
  'duplicate-listing': 'Duplicate listing',
  'suspected-scam': 'Suspected scam (asks for advance payment)',
  'unresponsive-seller': 'Seller unreachable or unresponsive',
  other: 'Other'
};

const STATUS_BADGES = {
  // bookings
  pending: ['badge-amber', 'Pending'],
  accepted: ['badge-green', 'Accepted'],
  rejected: ['badge-red', 'Rejected'],
  cancelled: ['', 'Cancelled'],
  completed: ['badge-blue', 'Completed'],
  // properties
  active: ['badge-green', 'Active'],
  inactive: ['', 'Unpublished'],
  removed: ['badge-red', 'Removed'],
  // users / reports
  suspended: ['badge-red', 'Suspended'],
  resolved: ['badge-green', 'Resolved'],
  dismissed: ['', 'Dismissed']
};

export function statusBadge(status, override) {
  const [cls, label] = STATUS_BADGES[status] || ['', status];
  return html`<span class="badge ${cls}">${override || label}</span>`;
}

/* ---------------------------------------------------------------------------
 * Toasts
 * ------------------------------------------------------------------------- */
let stack;
export function toast(message, type = 'success') {
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  render(el, html`${icon(type === 'error' ? 'circle-alert' : 'circle-check')}<span>${message}</span>`);
  stack.appendChild(el);
  setTimeout(() => el.remove(), type === 'error' ? 5000 : 3200);
}

/* ---------------------------------------------------------------------------
 * Form errors from the API ({ errors: [{ field, message }] })
 * ------------------------------------------------------------------------- */
export function clearFieldErrors(form) {
  qsa('.field.has-error', form).forEach((f) => f.classList.remove('has-error'));
  qsa('.field-error', form).forEach((e) => e.remove());
  const alert = qs('[data-form-alert]', form);
  if (alert) alert.hidden = true;
}

export function showFieldErrors(form, err) {
  clearFieldErrors(form);
  let shown = 0;
  (err.errors || []).forEach(({ field, message }) => {
    const input = form.querySelector(`[name="${CSS.escape(field)}"]`);
    const wrap = input && input.closest('.field');
    if (!wrap) return;
    wrap.classList.add('has-error');
    const p = document.createElement('p');
    p.className = 'field-error';
    p.textContent = message;
    wrap.appendChild(p);
    shown += 1;
  });
  const alert = qs('[data-form-alert]', form);
  if (alert && (!shown || !err.errors)) {
    alert.hidden = false;
    render(alert, html`${icon('circle-alert')}<span>${err.message || 'Something went wrong.'}</span>`);
  }
  const first = qs('.has-error input, .has-error select, .has-error textarea', form);
  if (first) first.focus();
}

/** Collect a form's fields into a plain object (checkbox groups become arrays). */
export function formData(form) {
  const data = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled || el.type === 'file') continue;
    if (el.type === 'checkbox') {
      if (form.querySelectorAll(`input[type=checkbox][name="${CSS.escape(el.name)}"]`).length > 1) {
        data[el.name] = data[el.name] || [];
        if (el.checked) data[el.name].push(el.value);
      } else data[el.name] = el.checked;
    } else if (el.type === 'radio') {
      if (el.checked) data[el.name] = el.value;
    } else data[el.name] = el.value.trim();
  }
  return data;
}

/* ---------------------------------------------------------------------------
 * Confirmation dialog (native <dialog>)
 * ------------------------------------------------------------------------- */
export function confirmDialog({ title, message, confirmText = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    render(dlg, html`
      <div class="modal__head"><h2>${title}</h2></div>
      <div class="modal__body"><p>${message}</p></div>
      <div class="modal__foot">
        <button type="button" class="btn btn-secondary" data-act="cancel">Cancel</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${confirmText}</button>
      </div>`);
    document.body.appendChild(dlg);
    const close = (val) => { dlg.close(); dlg.remove(); resolve(val); };
    dlg.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) close(act.dataset.act === 'ok');
      else if (e.target === dlg) close(false);
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(false); });
    dlg.showModal();
    qs('[data-act="ok"]', dlg).focus();
  });
}

/** Opens a <dialog> containing a form. onSubmit(data, form) may throw an API error to keep it open. */
export function formDialog({ title, body, submitText = 'Save', danger = false, onSubmit }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  render(dlg, html`
    <form novalidate>
      <div class="modal__head"><h2>${title}</h2>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal__body">
        <div class="alert alert-error" data-form-alert hidden></div>
        ${body}
      </div>
      <div class="modal__foot">
        <button type="button" class="btn btn-secondary" data-close>Cancel</button>
        <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${submitText}</button>
      </div>
    </form>`);
  document.body.appendChild(dlg);
  const form = qs('form', dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target === dlg) close(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = qs('button[type=submit]', form);
    setLoading(btn, true);
    try {
      await onSubmit(formData(form), form);
      close();
    } catch (err) {
      showFieldErrors(form, err);
    } finally {
      setLoading(btn, false);
    }
  });
  dlg.showModal();
  const first = qs('input, select, textarea', form);
  if (first) first.focus();
  return dlg;
}

/** Plain empty-state markup (used by the dashboard shell). */
export const emptyStateHtml = (iconName, title, text) =>
  html`<div class="empty"><span class="empty__icon">${icon(iconName)}</span><h3>${title}</h3>${text ? html`<p>${text}</p>` : ''}</div>`;
