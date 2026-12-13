import { api } from '../api.js';
import {
  html, raw, render, icon, qs, initials, priceHtml, typeLabel, formatArea, formatINR, formatDate,
  formatVisitDate, formatTime, todayStr, toast, setLoading, showFieldErrors, clearFieldErrors, formData,
  formDialog, REPORT_REASONS
} from '../utils.js';
import { mountSiteHeader, mountSiteFooter, propertyCard, emptyState, bindFavouriteButtons, loadFavouriteIds, favOption } from '../components.js';
import { showLocationMap, validCoords } from '../map.js';

const root = qs('#property-root');
const id = new URLSearchParams(location.search).get('id');
const loginHref = () => `/login?next=${encodeURIComponent(location.pathname + location.search)}`;

const TIME_SLOTS = [];
for (let h = 9; h <= 19; h += 1) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  if (h < 19) TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

function notFound(message) {
  render(root, emptyState({
    iconName: 'search',
    title: 'Property not found',
    text: message || 'This listing may have been removed or unpublished by the seller.',
    boxed: true,
    action: html`<a class="btn btn-primary" href="/properties">Browse properties</a>`
  }));
}

/* ---------------------------------------------------------------- gallery */
/**
 * Photo mosaic. The layout adapts to the number of photos (1, 2, 3 or 4+);
 * every photo opens the lightbox at that index.
 */
function gallery(images, title) {
  if (!images.length) {
    return html`<div class="gallery gallery--1"><div class="gallery__main"><div class="img-fallback">${icon('image')}<span>No photos uploaded</span></div></div></div>`;
  }
  const n = Math.min(images.length, 5);
  const tiles = images.slice(1, n);
  const photo = (src, i, eager) => html`
    <button type="button" class="gallery__photo" data-open="${i}" aria-label="Open photo ${i + 1} of ${images.length}">
      <img src="${src}" alt="${i === 0 ? `${title}, photo 1` : ''}" ${raw(eager ? '' : 'loading="lazy"')}>
    </button>`;
  return html`
    <div class="gallery gallery--${n >= 4 ? 4 : n}" data-gallery>
      <div class="gallery__main">${photo(images[0], 0, true)}</div>
      ${tiles.length ? html`<div class="gallery__tiles">${tiles.map((src, i) => photo(src, i + 1, false))}</div>` : ''}
      ${images.length > 1 ? html`<button type="button" class="btn btn-secondary btn-sm gallery__all" data-open="0">${icon('layout-grid', 'icon-sm')} Show all ${images.length} photos</button>` : ''}
    </div>`;
}

function openLightbox(images, title, start = 0) {
  let current = start;
  const dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', `Photos of ${title}`);
  render(dlg, html`
    <div class="lightbox__bar">
      <span class="lightbox__count" data-count aria-live="polite"></span>
      <button type="button" class="lightbox__btn" data-close aria-label="Close photos">${icon('x')}</button>
    </div>
    <figure class="lightbox__stage"><img data-img alt=""></figure>
    ${images.length > 1 ? html`
      <button type="button" class="lightbox__btn lightbox__nav lightbox__nav--prev" data-step="-1" aria-label="Previous photo">${icon('chevron-left')}</button>
      <button type="button" class="lightbox__btn lightbox__nav lightbox__nav--next" data-step="1" aria-label="Next photo">${icon('chevron-right')}</button>` : ''}`);
  const img = qs('[data-img]', dlg);
  const show = (i) => {
    current = (i + images.length) % images.length;
    img.src = images[current];
    img.alt = `${title}, photo ${current + 1}`;
    qs('[data-count]', dlg).textContent = `${current + 1} / ${images.length}`;
  };
  dlg.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) show(current + Number(step.dataset.step));
    if (e.target.closest('[data-close]') || e.target === dlg || e.target.classList.contains('lightbox__stage')) dlg.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });
  dlg.addEventListener('close', () => { dlg.remove(); document.body.classList.remove('no-scroll'); });
  document.body.appendChild(dlg);
  document.body.classList.add('no-scroll');
  show(start);
  dlg.showModal();
}

function bindGallery(images, title) {
  const el = qs('[data-gallery]', root);
  if (!el) return;
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open]');
    if (btn) openLightbox(images, title, Number(btn.dataset.open));
  });
}

/* ---------------------------------------------------------- booking panel */
function bookingPanel(p, ctx, user) {
  if (!user) {
    return html`<p class="booking__note">Log in with a buyer account to request a site visit. It takes less than a minute to register.</p>
      <a class="btn btn-primary btn-block btn-lg" href="${loginHref()}">Log in to book a visit</a>
      <p class="booking__sub">New here? <a href="/register?role=buyer">Create a buyer account</a></p>`;
  }
  if (ctx.isOwner) {
    return html`<div class="alert alert-info">${icon('info')}<span>This is your listing.</span></div>
      <a class="btn btn-secondary btn-block booking__after" href="/seller#/edit/${p._id}">${icon('pencil', 'icon-sm')} Edit listing</a>`;
  }
  if (user.role !== 'buyer') {
    return html`<div class="alert alert-info">${icon('info')}<span>Visit requests are available to buyer accounts.</span></div>`;
  }
  if (p.status !== 'active') return html`<div class="alert alert-warning">${icon('circle-alert')}<span>This listing is not accepting visits.</span></div>`;
  if (ctx.activeBooking) {
    const b = ctx.activeBooking;
    return html`<div class="alert ${b.status === 'accepted' ? 'alert-success' : 'alert-warning'}">${icon(b.status === 'accepted' ? 'calendar-check' : 'calendar-clock')}
      <span>Your visit on <strong>${formatVisitDate(b.visitDate)}</strong> at <strong>${formatTime(b.visitTime)}</strong> is ${b.status === 'accepted' ? 'confirmed by the seller' : 'awaiting the seller’s response'}.</span></div>
      <a class="btn btn-secondary btn-block booking__after" href="/buyer#/bookings">View my bookings</a>`;
  }
  return html`
    <form data-booking-form novalidate>
      <div class="alert alert-error" data-form-alert hidden></div>
      <div class="form-row">
        <div class="field">
          <label class="label" for="visitDate">Date</label>
          <input class="input" type="date" id="visitDate" name="visitDate" min="${todayStr()}" max="${todayStr(90)}" value="${todayStr(1)}" required>
        </div>
        <div class="field">
          <label class="label" for="visitTime">Time</label>
          <select class="select" id="visitTime" name="visitTime">
            ${TIME_SLOTS.map((t) => html`<option value="${t}" ${raw(t === '11:00' ? 'selected' : '')}>${formatTime(t)}</option>`)}
          </select>
        </div>
      </div>
      <div class="field">
        <label class="label" for="message">Message <span class="opt">(optional)</span></label>
        <textarea class="textarea" id="message" name="message" maxlength="500" rows="3" placeholder="Introduce yourself or ask the seller a question"></textarea>
      </div>
      <button type="submit" class="btn btn-primary btn-block btn-lg booking__submit">Request a visit</button>
      <p class="booking__sub">Free to request. Visits run 9 AM to 7 PM, up to 90 days ahead.</p>
    </form>`;
}

function bindBooking(p, ctx, user, rerender) {
  const form = qs('[data-booking-form]', root);
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const btn = qs('button[type=submit]', form);
    setLoading(btn, true);
    try {
      const data = formData(form);
      const res = await api.post('/api/bookings', { propertyId: p._id, ...data });
      toast(res.message);
      ctx.activeBooking = { status: 'pending', visitDate: res.data.visitDate, visitTime: res.data.visitTime };
      rerender();
    } catch (err) {
      showFieldErrors(form, err);
    } finally {
      setLoading(btn, false);
    }
  });
}

/* ---------------------------------------------------------------- report */
function openReportDialog(p, ctx, onDone) {
  formDialog({
    title: 'Report this listing',
    submitText: 'Submit report',
    danger: true,
    body: html`
      <p class="muted small modal__intro">Reports are reviewed by the UrbanNest administration team. The seller is not told who reported the listing.</p>
      <div class="field">
        <label class="label" for="reason">Reason</label>
        <select class="select" id="reason" name="reason" required>
          <option value="">Select a reason</option>
          ${Object.entries(REPORT_REASONS).map(([v, l]) => html`<option value="${v}">${l}</option>`)}
        </select>
      </div>
      <div class="field">
        <label class="label" for="description">Details <span class="opt">(required for “Other”)</span></label>
        <textarea class="textarea" id="description" name="description" maxlength="1000" rows="4" placeholder="What looks wrong about this listing?"></textarea>
      </div>`,
    onSubmit: async (data) => {
      const res = await api.post('/api/reports', { propertyId: p._id, ...data });
      toast(res.message);
      ctx.hasPendingReport = true;
      onDone();
    }
  });
}

/* ------------------------------------------------------------------ page */
function renderPage(p, ctx, similar, user, favSet) {
  const seller = p.seller || {};
  const images = p.images || [];
  const isBuyerOrGuest = !user || user.role === 'buyer';
  const fav = favSet.has(String(p._id));
  const perUnit = p.listingType === 'sale' && p.area ? `${formatINR(Math.round(p.price / p.area))} per sq ft` : 'per month, excluding deposit';

  const specs = [
    ['building-2', typeLabel(p.propertyType), 'Property type'],
    ['ruler', formatArea(p.area), 'Built-up area'],
    ...(p.bedrooms ? [['bed-double', p.bedrooms, p.bedrooms === 1 ? 'Bedroom' : 'Bedrooms']] : []),
    ...(p.bathrooms ? [['bath', p.bathrooms, p.bathrooms === 1 ? 'Bathroom' : 'Bathrooms']] : []),
    ['calendar', formatDate(p.createdAt, { day: 'numeric', month: 'short', year: 'numeric' }), 'Listed on']
  ];

  render(root, html`
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a>${icon('chevron-right')}
      <a href="/properties">Properties</a>${icon('chevron-right')}
      <a href="/properties?city=${encodeURIComponent(p.city)}">${p.city}</a>${icon('chevron-right')}
      <span aria-current="page">${p.title}</span>
    </nav>

    ${p.status !== 'active' ? html`<div class="alert alert-warning detail-alert">${icon('eye-off')}
      <span>${p.status === 'removed' ? 'This listing was removed by an administrator and is not visible to the public.' : 'This listing is unpublished and only visible to you.'}</span></div>` : ''}

    <div class="detail-head">
      <div>
        <h1>${p.title}</h1>
        <p class="detail-head__loc">${p.listingType === 'rent' ? 'For rent' : 'For sale'} · ${p.address}, ${p.city}, ${p.state}</p>
      </div>
      <div class="detail-head__actions">
        <button type="button" class="btn btn-ghost btn-sm" data-copy-link>${icon('link', 'icon-sm')}<span>Copy link</span></button>
        ${isBuyerOrGuest ? html`<button type="button" class="btn btn-ghost btn-sm fav-btn ${fav ? 'is-active' : ''}" data-fav-main aria-pressed="${fav ? 'true' : 'false'}">
          ${icon('heart', 'icon-sm')}<span>${fav ? 'Saved' : 'Save'}</span></button>` : ''}
      </div>
    </div>

    ${gallery(images, p.title)}

    <div class="detail-layout">
      <div class="detail-main">
        <dl class="spec-strip">
          ${specs.map(([ic, value, label]) => html`<div>${icon(ic)}<dt>${label}</dt><dd>${value}</dd></div>`)}
        </dl>

        <section class="detail-section" aria-labelledby="d-about">
          <h2 id="d-about">About this property</h2>
          <p class="desc">${p.description}</p>
        </section>

        <section class="detail-section" aria-labelledby="d-amenities">
          <h2 id="d-amenities">Amenities</h2>
          ${p.amenities && p.amenities.length
            ? html`<ul class="amenities">${p.amenities.map((a) => html`<li>${icon('check', 'icon-sm')}${a}</li>`)}</ul>`
            : html`<p class="muted">The seller has not listed any amenities.</p>`}
        </section>

        <section class="detail-section" aria-labelledby="d-location">
          <h2 id="d-location">Location</h2>
          <p class="map-note">${p.address}, ${p.city}, ${p.state}</p>
          <div class="map" id="property-map" role="region" aria-label="Map showing the property location"></div>
          ${validCoords(p.latitude, p.longitude) ? html`<p class="map-note"><a class="text-link" href="https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=16/${p.latitude}/${p.longitude}" target="_blank" rel="noopener noreferrer">Open in OpenStreetMap ${icon('external-link', 'icon-sm')}</a></p>` : ''}
        </section>
      </div>

      <aside class="detail-aside">
        <div class="booking" id="booking">
          <div class="booking__price">${priceHtml(p)}</div>
          <p class="booking__per">${perUnit}</p>

          <h2 class="booking__title">Book a site visit</h2>
          <div data-booking>${bookingPanel(p, ctx, user)}</div>

          <div class="booking__seller">
            <span class="avatar">${initials(seller.name)}</span>
            <div>
              <p class="booking__seller-name">${seller.name || 'UrbanNest seller'}</p>
              <p class="booking__seller-meta">Seller · on UrbanNest since ${formatDate(seller.createdAt, { month: 'short', year: 'numeric' })}</p>
            </div>
          </div>
          ${seller.email || seller.phone
            ? html`<ul class="contact-list">
                ${seller.phone ? html`<li><a href="tel:+91${seller.phone}">${icon('phone', 'icon-sm')}+91 ${seller.phone}</a></li>` : ''}
                ${seller.email ? html`<li><a href="mailto:${seller.email}">${icon('mail', 'icon-sm')}${seller.email}</a></li>` : ''}
              </ul>`
            : isBuyerOrGuest ? html`<p class="booking__sub">The seller’s phone and email are shared with you once they accept your visit.</p>` : ''}
        </div>
        <div class="report-wrap" data-report>${reportLink(ctx, user)}</div>
      </aside>
    </div>

    ${similar.length ? html`
      <section class="detail-similar" aria-labelledby="d-similar">
        <div class="section-head">
          <h2 id="d-similar">More in ${p.city}</h2>
          <a class="text-link" href="/properties?city=${encodeURIComponent(p.city)}">See all ${icon('arrow-right', 'icon-sm')}</a>
        </div>
        <div class="property-grid similar-grid" data-similar>${similar.map((s) => propertyCard(s, { fav: favOption(user, favSet, s._id) }))}</div>
      </section>` : ''}

    ${isBuyerOrGuest && !ctx.isOwner ? html`
      <div class="mobile-book" data-mobile-book>
        <div><div class="mobile-book__price">${priceHtml(p)}</div><span>${p.listingType === 'rent' ? 'per month' : formatArea(p.area)}</span></div>
        <a class="btn btn-primary" href="#booking">Book a visit</a>
      </div>` : ''}
  `);
  document.body.classList.toggle('has-mobile-book', Boolean(qs('[data-mobile-book]', root)));
}

function reportLink(ctx, user) {
  if (ctx.isOwner || (user && user.role !== 'buyer')) return '';
  if (ctx.hasPendingReport) return html`<p class="report-link is-done">${icon('circle-check', 'icon-sm')} You reported this listing. Our team is reviewing it.</p>`;
  return html`<button type="button" class="report-link" data-report-btn>${icon('flag', 'icon-sm')} Report this listing</button>`;
}

(async function init() {
  mountSiteFooter();
  const user = await mountSiteHeader('all');
  if (!id) return notFound('No property was specified.');

  let data;
  try {
    data = (await api.get(`/api/properties/${encodeURIComponent(id)}`)).data;
  } catch (err) {
    return notFound(err.status === 404 ? undefined : err.message);
  }
  const { property: p, context: ctx, similar } = data;
  document.title = `${p.title} · UrbanNest`;
  const favSet = await loadFavouriteIds(user);

  renderPage(p, ctx, similar, user, favSet);
  bindGallery(p.images || [], p.title);
  showLocationMap(qs('#property-map'), { latitude: p.latitude, longitude: p.longitude, label: p.title });

  const rerenderBooking = () => {
    render(qs('[data-booking]', root), bookingPanel(p, ctx, user));
    bindBooking(p, ctx, user, rerenderBooking);
  };
  bindBooking(p, ctx, user, rerenderBooking);

  const similarEl = qs('[data-similar]', root);
  if (similarEl) bindFavouriteButtons(similarEl, { user, favSet });

  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-report-btn]')) {
      if (!user) { location.href = loginHref(); return; }
      openReportDialog(p, ctx, () => render(qs('[data-report]', root), reportLink(ctx, user)));
    }
    if (e.target.closest('[data-copy-link]')) {
      try {
        await navigator.clipboard.writeText(location.href);
        toast('Link copied to clipboard.');
      } catch {
        toast('Could not copy automatically. Copy the address from your browser bar.', 'error');
      }
    }
    const favBtn = e.target.closest('[data-fav-main]');
    if (favBtn) {
      if (!user) { location.href = loginHref(); return; }
      const active = favSet.has(String(p._id));
      favBtn.disabled = true;
      try {
        if (active) { await api.del(`/api/favourites/${p._id}`); favSet.delete(String(p._id)); toast('Removed from saved properties.'); }
        else { await api.post('/api/favourites', { propertyId: p._id }); favSet.add(String(p._id)); toast('Saved to your favourites.'); }
        const now = favSet.has(String(p._id));
        favBtn.classList.toggle('is-active', now);
        favBtn.setAttribute('aria-pressed', String(now));
        favBtn.querySelector('span').textContent = now ? 'Saved' : 'Save';
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        favBtn.disabled = false;
      }
    }
  });
})();
