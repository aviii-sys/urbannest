import { api } from '../api.js';
import { qs } from '../utils.js';
import { mountSiteHeader, mountSiteFooter, loadFavouriteIds } from '../components.js';
import { createListing } from '../listing.js';

(async function init() {
  mountSiteFooter();
  const params = Object.fromEntries(new URLSearchParams(location.search));
  const active = params.listingType === 'sale' ? 'buy' : params.listingType === 'rent' ? 'rent' : 'all';
  const user = await mountSiteHeader(active);

  const title = { buy: 'Properties for sale', rent: 'Properties for rent', all: 'All properties' }[active];
  qs('#page-title').textContent = params.city ? `${title} in ${params.city}` : title;

  let cities = [];
  try { cities = (await api.get('/api/properties/summary')).data.cities; } catch { /* filters still work without counts */ }
  const favSet = await loadFavouriteIds(user);
  createListing({ root: qs('#listing-root'), user, favSet, syncUrl: true, initial: params, cities });
})();
