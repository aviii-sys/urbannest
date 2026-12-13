import { api } from '../api.js';
import {
  html, raw, render, icon, qs, qsa, statusBadge, formatVisitDate, formatTime, formatDate, timeAgo, priceHtml,
  formatPriceShort, toast, confirmDialog, formDialog, setLoading, showFieldErrors, clearFieldErrors, todayStr,
  PROPERTY_TYPES, typeLabel
} from '../utils.js';
import { requireRole } from '../auth.js';
import { emptyState } from '../components.js';
import { createDashboard, viewHead, statCard, statusTabs, statusList } from '../dashboard.js';
import { createLocationPicker, validCoords } from '../map.js';
import { mountProfileView } from './profile.js';

const user = await requireRole('seller');

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

async function refreshCounts() {
  try {
    const { data } = await api.get('/api/users/me/dashboard');
    dash.setCount('requests', data.bookings.pending || 0);
    return data;
  } catch { return null; }
}

/* ---------------------------------------------------------------- overview */
async function overview(view, _params, stale) {
  const data = await refreshCounts();
  if (stale() || !data) return;
  const { properties: p, bookings: b } = data;

  render(view, html`
    ${viewHead(`Hello, ${user.name.split(' ')[0]}`, 'An overview of your listings and visit requests.',
      html`<a class="btn btn-primary" href="#/add">${icon('plus')} Add property</a>`)}
    <div class="stats">
      ${statCard('Total properties', p.total, 'building-2', p.removed ? `${p.removed} removed by moderation` : '')}
      ${statCard('Active listings', p.active, 'eye', 'Visible to buyers')}
      ${statCard('Unpublished', p.inactive, 'eye-off', 'Hidden from search')}
      ${statCard('Booking requests', b.total, 'calendar', html`${b.pending ? html`<span class="warn">${b.pending} awaiting your reply</span>` : 'No pending requests'}`)}
    </div>
    <div class="grid-2">
      <section class="panel">
        <div class="panel__head"><h2>Latest visit requests</h2><a class="link-btn small" href="#/bookings">All requests ${icon('arrow-right', 'icon-sm')}</a></div>
        ${data.recentBookings.length ? html`<ul class="list">${data.recentBookings.map((r) => html`
          <li class="list-item">
            <div class="list-item__main">
              <div class="list-item__title">${r.buyer ? r.buyer.name : 'Buyer'} · ${r.property ? r.property.title : 'Deleted listing'}</div>
              <div class="list-item__meta"><span>${icon('calendar')}${formatVisitDate(r.visitDate)}</span><span>${icon('clock')}${formatTime(r.visitTime)}</span><span>${timeAgo(r.createdAt)}</span></div>
            </div>
            <div class="list-item__aside">${statusBadge(r.status)}</div>
          </li>`)}</ul>` : html`<div class="panel__body">${emptyState({ iconName: 'inbox', title: 'No visit requests yet', text: 'Requests from buyers will appear here.' })}</div>`}
      </section>
      ${statusList('Requests by status', [['pending', 'Pending', b.pending], ['accepted', 'Accepted', b.accepted], ['completed', 'Completed', b.completed], ['rejected', 'Rejected', b.rejected], ['cancelled', 'Cancelled', b.cancelled]], '#/bookings')}
    </div>`);
}

/* -------------------------------------------------------------- properties */
async function properties(view, params, stale) {
  const status = params[0] || '';
  const res = await api.get('/api/properties/mine');
  if (stale()) return;
  const all = res.data;
  const counts = all.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});
  let items = status ? all.filter((p) => p.status === status) : all;

  render(view, html`
    ${viewHead('My properties', `${all.length} ${all.length === 1 ? 'listing' : 'listings'}`, html`<a class="btn btn-primary" href="#/add">${icon('plus')} Add property</a>`)}
    <section class="panel">
      ${statusTabs([['', 'All', all.length], ['active', 'Active', counts.active || 0], ['inactive', 'Unpublished', counts.inactive || 0], ['removed', 'Removed', counts.removed || 0]], status)}
      <div class="toolbar">
        <div class="input-group">${icon('search')}<input class="input" type="search" placeholder="Search by title" data-search aria-label="Search your properties"></div>
      </div>
      <div data-table></div>
    </section>`);

  const table = qs('[data-table]', view);
  const draw = () => {
    if (!items.length) {
      render(table, html`<div class="panel__body">${emptyState({ iconName: 'building-2', title: all.length ? 'No properties match' : 'You have not listed any properties', text: all.length ? 'Try a different filter.' : 'Add your first property to start receiving visit requests.', action: all.length ? '' : html`<a class="btn btn-primary" href="#/add">Add property</a>` })}</div>`);
      return;
    }
    render(table, html`
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Property</th><th>Price</th><th>Status</th><th>Requests</th><th>Listed</th><th class="sr-only">Actions</th></tr></thead>
        <tbody>${items.map((p) => html`
          <tr>
            <td><div class="cell-property">
              ${p.images[0] ? html`<img class="thumb" src="${p.images[0]}" alt="">` : html`<div class="thumb"></div>`}
              <div><div class="cell-main">${p.title}</div><div class="cell-sub">${typeLabel(p.propertyType)} · ${p.city}</div></div>
            </div></td>
            <td>${priceHtml(p)}</td>
            <td>${statusBadge(p.status)}</td>
            <td>${p.bookingCount}${p.pendingBookings ? html` <span class="badge badge-amber">${p.pendingBookings} new</span>` : ''}</td>
            <td class="cell-sub">${formatDate(p.createdAt)}</td>
            <td><div class="actions">
              ${p.status !== 'removed' ? html`
                <a class="btn btn-ghost btn-sm btn-icon" href="/property?id=${p._id}" title="View" aria-label="View listing">${icon('eye')}</a>
                <a class="btn btn-ghost btn-sm btn-icon" href="#/edit/${p._id}" title="Edit" aria-label="Edit listing">${icon('pencil')}</a>
                <button type="button" class="btn btn-secondary btn-sm" data-toggle="${p._id}" data-next="${p.status === 'active' ? 'inactive' : 'active'}">${p.status === 'active' ? 'Unpublish' : 'Publish'}</button>` : html`<span class="cell-sub">Removed by admin</span>`}
              <button type="button" class="btn btn-ghost btn-sm btn-icon" data-delete="${p._id}" title="Delete" aria-label="Delete listing">${icon('trash-2')}</button>
            </div></td>
          </tr>`)}</tbody>
      </table></div>`);
  };
  draw();

  qs('[data-search]', view).addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    items = (status ? all.filter((p) => p.status === status) : all).filter((p) => p.title.toLowerCase().includes(q) || p.city.toLowerCase().includes(q));
    draw();
  });

  view.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) location.hash = `#/properties${tab.dataset.tab ? `/${tab.dataset.tab}` : ''}`;

    const toggle = e.target.closest('[data-toggle]');
    if (toggle) {
      setLoading(toggle, true);
      try {
        const r = await api.patch(`/api/properties/${toggle.dataset.toggle}/status`, { status: toggle.dataset.next });
        toast(r.message);
        dash.refresh();
      } catch (err) { toast(err.message, 'error'); setLoading(toggle, false); }
    }

    const del = e.target.closest('[data-delete]');
    if (del) {
      const p = all.find((x) => x._id === del.dataset.delete);
      const ok = await confirmDialog({
        title: 'Delete this property?',
        message: `“${p.title}” will be permanently deleted. Pending and accepted visit requests for it will be cancelled. This cannot be undone.`,
        confirmText: 'Delete property',
        danger: true
      });
      if (!ok) return;
      try {
        const r = await api.del(`/api/properties/${p._id}`);
        toast(r.message);
        refreshCounts();
        dash.refresh();
      } catch (err) { toast(err.message, 'error'); }
    }
  });
}

/* ----------------------------------------------------------- property form */
let metaCache;
async function getMeta() {
  if (!metaCache) metaCache = (await api.get('/api/properties/meta')).data;
  return metaCache;
}

async function propertyForm(view, params, stale) {
  const editId = params[0];
  const [meta, existing] = await Promise.all([getMeta(), editId ? api.get(`/api/properties/mine/${encodeURIComponent(editId)}`).then((r) => r.data) : null]);
  if (stale()) return;
  if (existing && existing.status === 'removed') {
    render(view, emptyState({ iconName: 'shield-alert', title: 'This listing was removed', text: 'Listings removed by an administrator cannot be edited.', action: html`<a class="btn btn-secondary" href="#/properties">Back to my properties</a>` }));
    return;
  }
  const p = existing || { listingType: 'sale', amenities: [], images: [], bedrooms: '', bathrooms: '' };
  let keptImages = [...(p.images || [])];
  let newFiles = [];
  const amenities = [...new Set([...meta.amenities, ...(p.amenities || [])])];

  render(view, html`
    ${viewHead(existing ? 'Edit property' : 'Add a property', existing ? p.title : 'Fill in the details buyers need to evaluate your property.',
      html`<a class="btn btn-secondary" href="#/properties">Cancel</a>`)}
    <form class="panel form-panel" data-property-form novalidate>
      <div class="form-section">
        <div class="alert alert-error form-alert" data-form-alert hidden></div>
        <div class="form-section__head"><h2>Basic details</h2><p>A clear title and description help buyers find your listing.</p></div>
        <div class="field">
          <label class="label" for="title">Title</label>
          <input class="input" id="title" name="title" value="${p.title || ''}" maxlength="120" required placeholder="e.g. 3 BHK Apartment with Park View in Baner">
        </div>
        <div class="field">
          <label class="label" for="description">Description</label>
          <textarea class="textarea" id="description" name="description" rows="6" maxlength="4000" required placeholder="Describe the layout, condition, surroundings and anything a buyer should know (at least 30 characters).">${p.description || ''}</textarea>
        </div>
        <div class="form-row">
          <div class="field">
            <label class="label" for="propertyType">Property type</label>
            <select class="select" id="propertyType" name="propertyType" required>
              <option value="">Select type</option>
              ${meta.propertyTypes.map((t) => html`<option value="${t}" ${raw(p.propertyType === t ? 'selected' : '')}>${PROPERTY_TYPES[t] ? PROPERTY_TYPES[t].label : t}</option>`)}
            </select>
          </div>
          <div class="field">
            <span class="label">Listing for</span>
            <div class="seg" role="radiogroup">
              <input type="radio" id="lt-sale" name="listingType" value="sale" ${raw(p.listingType === 'sale' ? 'checked' : '')}><label for="lt-sale">Sale</label>
              <input type="radio" id="lt-rent" name="listingType" value="rent" ${raw(p.listingType === 'rent' ? 'checked' : '')}><label for="lt-rent">Rent</label>
            </div>
          </div>
        </div>
      </div>

      <div class="form-section">
        <div class="form-section__head"><h2>Price and size</h2><p>Enter the full amount in rupees. For rentals, enter the monthly rent.</p></div>
        <div class="form-row">
          <div class="field">
            <label class="label" for="price" data-price-label>${p.listingType === 'rent' ? 'Monthly rent (₹)' : 'Price (₹)'}</label>
            <input class="input" id="price" name="price" type="number" min="1000" step="1" value="${p.price || ''}" required inputmode="numeric">
            <p class="field-hint" data-price-hint>${p.price ? formatPriceShort(p.price) : ''}</p>
          </div>
          <div class="field">
            <label class="label" for="area">Area (sq ft)</label>
            <input class="input" id="area" name="area" type="number" min="50" step="1" value="${p.area || ''}" required inputmode="numeric">
          </div>
        </div>
        <div class="form-row">
          <div class="field">
            <label class="label" for="bedrooms">Bedrooms</label>
            <input class="input" id="bedrooms" name="bedrooms" type="number" min="0" max="20" step="1" value="${p.bedrooms ?? ''}" placeholder="0 for plots / commercial">
          </div>
          <div class="field">
            <label class="label" for="bathrooms">Bathrooms</label>
            <input class="input" id="bathrooms" name="bathrooms" type="number" min="0" max="20" step="1" value="${p.bathrooms ?? ''}">
          </div>
        </div>
      </div>

      <div class="form-section">
        <div class="form-section__head"><h2>Location</h2><p>Click on the map or drag the pin to mark the exact location. Buyers see this on the listing page.</p></div>
        <div class="field">
          <label class="label" for="address">Address / locality</label>
          <input class="input" id="address" name="address" value="${p.address || ''}" maxlength="200" required placeholder="e.g. Lane 4, Baner Road">
        </div>
        <div class="form-row">
          <div class="field">
            <label class="label" for="city">City</label>
            <input class="input" id="city" name="city" value="${p.city || ''}" maxlength="60" required list="city-list">
            <datalist id="city-list">${['Dehradun', 'Delhi', 'Noida', 'Bengaluru', 'Mumbai', 'Pune'].map((c) => html`<option value="${c}"></option>`)}</datalist>
          </div>
          <div class="field">
            <label class="label" for="state">State</label>
            <input class="input" id="state" name="state" value="${p.state || ''}" maxlength="60" required list="state-list">
            <datalist id="state-list">${STATES.map((s) => html`<option value="${s}"></option>`)}</datalist>
          </div>
        </div>
        <div class="map map-picker" data-map role="application" aria-label="Map to choose the property location"></div>
        <div class="coords">
          <div class="field"><label class="label" for="latitude">Latitude</label><input class="input" id="latitude" name="latitude" type="number" step="any" min="-90" max="90" value="${p.latitude ?? ''}"></div>
          <div class="field"><label class="label" for="longitude">Longitude</label><input class="input" id="longitude" name="longitude" type="number" step="any" min="-180" max="180" value="${p.longitude ?? ''}"></div>
          <button type="button" class="btn btn-secondary" data-clear-pin>${icon('rotate-ccw', 'icon-sm')} Clear pin</button>
        </div>
      </div>

      <div class="form-section">
        <div class="form-section__head"><h2>Amenities</h2></div>
        <div class="amenity-grid">
          ${amenities.map((a, i) => html`<label class="checkbox" for="am-${i}"><input type="checkbox" id="am-${i}" name="amenities" value="${a}" ${raw((p.amenities || []).includes(a) ? 'checked' : '')}>${a}</label>`)}
        </div>
      </div>

      <div class="form-section">
        <div class="form-section__head"><h2>Photos</h2><p>Up to ${meta.maxImages} images, JPEG, PNG or WebP, ${meta.maxUploadMb} MB each. The first photo is used as the cover.</p></div>
        <div class="field">
          <label class="upload-drop" for="images" data-drop>
            ${icon('upload')}
            <span><strong>Choose photos</strong> or drag them here</span>
          </label>
          <input class="sr-only" id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple>
        </div>
        <div class="image-list" data-images></div>
      </div>

      ${existing ? '' : html`<div class="form-section"><label class="checkbox"><input type="checkbox" name="publish" checked> Publish immediately (uncheck to save as unpublished)</label></div>`}

      <div class="form-actions">
        <a class="btn btn-secondary" href="#/properties">Cancel</a>
        <button type="submit" class="btn btn-primary">${existing ? 'Save changes' : 'Publish property'}</button>
      </div>
    </form>`);

  const form = qs('[data-property-form]', view);

  // Price helper text and label
  const priceHint = qs('[data-price-hint]', form);
  form.price.addEventListener('input', () => { priceHint.textContent = Number(form.price.value) >= 1000 ? formatPriceShort(form.price.value) : ''; });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'listingType') qs('[data-price-label]', form).textContent = e.target.value === 'rent' ? 'Monthly rent (₹)' : 'Price (₹)';
  });

  // Map picker <-> coordinate inputs
  const picker = createLocationPicker(qs('[data-map]', form), {
    latitude: p.latitude,
    longitude: p.longitude,
    onChange: ({ latitude, longitude }) => { form.latitude.value = latitude; form.longitude.value = longitude; }
  });
  const syncFromInputs = () => { if (validCoords(form.latitude.value, form.longitude.value)) picker.setPosition(form.latitude.value, form.longitude.value); };
  form.latitude.addEventListener('change', syncFromInputs);
  form.longitude.addEventListener('change', syncFromInputs);
  form.city.addEventListener('change', () => picker.centerOnCity(form.city.value));
  if (!validCoords(p.latitude, p.longitude) && p.city) picker.centerOnCity(p.city);
  qs('[data-clear-pin]', form).addEventListener('click', () => { picker.clear(); form.latitude.value = ''; form.longitude.value = ''; });

  // Images: existing + newly selected files with previews
  const imagesEl = qs('[data-images]', form);
  const fileInput = form.images;
  const previews = new Map();
  const drawImages = () => {
    const total = keptImages.length + newFiles.length;
    render(imagesEl, html`
      ${keptImages.map((src, i) => html`<div class="image-item"><img src="${src}" alt="">${i === 0 ? html`<span class="badge badge-solid cover-tag">Cover</span>` : ''}<button type="button" data-remove-existing="${i}" aria-label="Remove photo">${icon('x', 'icon-sm')}</button></div>`)}
      ${newFiles.map((f, i) => html`<div class="image-item"><img src="${previews.get(f)}" alt="">${keptImages.length === 0 && i === 0 ? html`<span class="badge badge-solid cover-tag">Cover</span>` : ''}<button type="button" data-remove-new="${i}" aria-label="Remove photo">${icon('x', 'icon-sm')}</button></div>`)}`);
    qs('[data-drop]', form).hidden = total >= meta.maxImages;
  };
  const addFiles = (files) => {
    const errors = [];
    for (const f of files) {
      if (keptImages.length + newFiles.length >= meta.maxImages) { errors.push(`You can add at most ${meta.maxImages} photos.`); break; }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { errors.push(`${f.name}: only JPEG, PNG or WebP images are allowed.`); continue; }
      if (f.size > meta.maxUploadMb * 1024 * 1024) { errors.push(`${f.name} is larger than ${meta.maxUploadMb} MB.`); continue; }
      previews.set(f, URL.createObjectURL(f));
      newFiles.push(f);
    }
    if (errors.length) toast(errors[0], 'error');
    drawImages();
  };
  fileInput.addEventListener('change', () => { addFiles([...fileInput.files]); fileInput.value = ''; });
  const drop = qs('[data-drop]', form);
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-drag'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-drag'); }));
  drop.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));
  imagesEl.addEventListener('click', (e) => {
    const ex = e.target.closest('[data-remove-existing]');
    if (ex) { keptImages.splice(Number(ex.dataset.removeExisting), 1); drawImages(); }
    const nw = e.target.closest('[data-remove-new]');
    if (nw) {
      const [f] = newFiles.splice(Number(nw.dataset.removeNew), 1);
      URL.revokeObjectURL(previews.get(f));
      previews.delete(f);
      drawImages();
    }
  });
  drawImages();

  // Submit as multipart/form-data
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const fd = new FormData();
    ['title', 'description', 'propertyType', 'price', 'area', 'bedrooms', 'bathrooms', 'address', 'city', 'state', 'latitude', 'longitude']
      .forEach((name) => fd.append(name, form.elements[name].value.trim()));
    const lt = form.querySelector('input[name=listingType]:checked');
    if (lt) fd.append('listingType', lt.value);
    fd.append('amenities', JSON.stringify(qsa('input[name=amenities]:checked', form).map((c) => c.value)));
    if (existing) fd.append('existingImages', JSON.stringify(keptImages));
    else fd.append('status', form.publish.checked ? 'active' : 'inactive');
    newFiles.forEach((f) => fd.append('images', f));

    const btn = qs('button[type=submit]', form);
    setLoading(btn, true);
    try {
      const res = existing ? await api.patchForm(`/api/properties/${existing._id}`, fd) : await api.postForm('/api/properties', fd);
      previews.forEach((url) => URL.revokeObjectURL(url));
      toast(res.message);
      location.hash = '#/properties';
    } catch (err) {
      showFieldErrors(form, err);
      if (err.errors && err.errors.some((x) => x.field === 'images')) toast(err.errors.find((x) => x.field === 'images').message, 'error');
      setLoading(btn, false);
    }
  });
}

/* ---------------------------------------------------------------- bookings */
const BOOKING_TABS = [['', 'All'], ['pending', 'Pending'], ['accepted', 'Accepted'], ['completed', 'Completed'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']];

async function bookings(view, params, stale) {
  const status = params[0] || '';
  const res = await api.get('/api/bookings/received');
  if (stale()) return;
  const all = res.data;
  const counts = all.reduce((acc, b) => ({ ...acc, [b.status]: (acc[b.status] || 0) + 1 }), {});
  const items = status ? all.filter((b) => b.status === status) : all;
  const today = todayStr();

  render(view, html`
    ${viewHead('Booking requests', 'Visit requests from buyers for your properties.')}
    <section class="panel">
      ${statusTabs(BOOKING_TABS.map(([v, l]) => [v, l, v ? counts[v] || 0 : all.length]), status)}
      ${items.length ? html`<ul class="list">${items.map((b) => {
        const day = new Date(b.visitDate).toISOString().slice(0, 10);
        return html`
          <li class="list-item">
            ${b.property && b.property.images && b.property.images[0] ? html`<img class="thumb" src="${b.property.images[0]}" alt="">` : ''}
            <div class="list-item__main">
              <div class="list-item__title">${b.property ? html`<a href="/property?id=${b.property._id}">${b.property.title}</a>` : 'Deleted listing'}</div>
              <div class="list-item__meta">
                <span>${icon('calendar')}${formatVisitDate(b.visitDate)}</span>
                <span>${icon('clock')}${formatTime(b.visitTime)}</span>
                ${b.buyer ? html`<span>${icon('user')}${b.buyer.name}</span>` : ''}
                ${b.buyer && b.buyer.phone ? html`<span>${icon('phone')}+91 ${b.buyer.phone}</span>` : ''}
                ${b.buyer ? html`<span>${icon('mail')}${b.buyer.email}</span>` : ''}
                <span>Received ${timeAgo(b.createdAt)}</span>
              </div>
              ${b.message ? html`<div class="note"><strong>Buyer’s message:</strong> ${b.message}</div>` : ''}
              ${b.sellerNote ? html`<div class="note"><strong>Your note:</strong> ${b.sellerNote}</div>` : ''}
            </div>
            <div class="list-item__aside">
              ${statusBadge(b.status)}
              ${b.status === 'pending' ? html`
                <button type="button" class="btn btn-primary btn-sm" data-respond="${b._id}" data-status="accepted">${icon('check', 'icon-sm')} Accept</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-respond="${b._id}" data-status="rejected">Reject</button>` : ''}
              ${b.status === 'accepted' && day <= today ? html`<button type="button" class="btn btn-secondary btn-sm" data-respond="${b._id}" data-status="completed">Mark completed</button>` : ''}
            </div>
          </li>`;
      })}</ul>` : html`<div class="panel__body">${emptyState({ iconName: 'inbox', title: status ? `No ${status} requests` : 'No visit requests yet', text: 'When buyers request a visit, it will show up here.' })}</div>`}
    </section>`);

  view.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) location.hash = `#/bookings${tab.dataset.tab ? `/${tab.dataset.tab}` : ''}`;
    const btn = e.target.closest('[data-respond]');
    if (!btn) return;
    const next = btn.dataset.status;
    const titles = { accepted: 'Accept visit request', rejected: 'Reject visit request', completed: 'Mark visit as completed' };
    formDialog({
      title: titles[next],
      submitText: { accepted: 'Accept', rejected: 'Reject', completed: 'Mark completed' }[next],
      danger: next === 'rejected',
      body: html`
        <p class="muted small modal__intro">${next === 'accepted' ? 'The buyer will see your contact details once you accept.' : next === 'rejected' ? 'Let the buyer know why, or suggest another time.' : 'Confirm that this site visit took place.'}</p>
        <div class="field">
          <label class="label" for="sellerNote">Note to buyer <span class="opt">(optional)</span></label>
          <textarea class="textarea" id="sellerNote" name="sellerNote" maxlength="300" rows="3"></textarea>
        </div>`,
      onSubmit: async (data) => {
        const r = await api.patch(`/api/bookings/${btn.dataset.respond}/status`, { status: next, sellerNote: data.sellerNote });
        toast(r.message);
        refreshCounts();
        dash.refresh();
      }
    });
  });
}

const dash = createDashboard({
  user,
  roleLabel: 'Seller account',
  defaultRoute: 'overview',
  nav: [
    { route: 'overview', label: 'Overview', icon: 'layout-dashboard' },
    { route: 'properties', label: 'My properties', icon: 'building-2', also: ['edit'] },
    { route: 'add', label: 'Add property', icon: 'plus' },
    { route: 'bookings', label: 'Booking requests', icon: 'calendar', countKey: 'requests' },
    { sep: true },
    { route: 'profile', label: 'Profile', icon: 'user' },
    { href: '/', label: 'Back to website', icon: 'house' }
  ],
  routes: {
    overview,
    properties,
    add: (view, _p, stale) => propertyForm(view, [], stale),
    edit: (view, params, stale) => {
      if (!params[0]) { location.hash = '#/properties'; return null; }
      return propertyForm(view, params, stale);
    },
    bookings,
    profile: (view) => mountProfileView(view, user)
  }
});
refreshCounts();
