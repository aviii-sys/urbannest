/**
 * Generates documentation/UrbanNest.postman_collection.json.
 * The collection runs top to bottom (Collection Runner or newman) against freshly seeded data:
 *   node scripts/dev/build-postman.js
 */
const fs = require('fs');
const path = require('path');

const json = (o) => ({ mode: 'raw', raw: JSON.stringify(o, null, 2), options: { raw: { language: 'json' } } });
const expect = (code) => `pm.test("status ${code}", () => pm.response.to.have.status(${code}));`;
const ok2xx = 'pm.test("status 2xx", () => pm.expect(pm.response.code).to.be.within(200, 299));';
const saveToken = ['const r = pm.response.json();', 'if (r.data && r.data.token) pm.collectionVariables.set("token", r.data.token);', ok2xx];
const saveVar = (name, expr = 'r.data._id') => ['const r = pm.response.json();', `if (r.success) pm.collectionVariables.set("${name}", ${expr});`, ok2xx];

function req(name, method, urlPath, { body, tests = [ok2xx], noauth, description } = {}) {
  const [p, qs] = urlPath.split('?');
  const item = {
    name,
    request: {
      method,
      header: body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
      url: {
        raw: `{{baseUrl}}${urlPath}`,
        host: ['{{baseUrl}}'],
        path: p.split('/').filter(Boolean),
        ...(qs ? { query: qs.split('&').map((kv) => { const [key, value] = kv.split('='); return { key, value }; }) } : {})
      },
      ...(body ? { body: json(body) } : {}),
      ...(noauth ? { auth: { type: 'noauth' } } : {}),
      ...(description ? { description } : {})
    }
  };
  if (tests) item.event = [{ listen: 'test', script: { type: 'text/javascript', exec: tests } }];
  return item;
}

const login = (who, email, password) => req(`Login as ${who}`, 'POST', '/auth/login', { noauth: true, tests: saveToken, body: { email, password } });
const loginBuyer = () => login('buyer', 'aarav.sharma@example.com', 'Buyer@123');
const loginSeller = () => login('seller', 'rohan.mehta@example.com', 'Seller@123');
const loginAdmin = () => login('admin', 'admin@urbannest.local', 'Admin@12345');

// Visit date three days ahead, computed when the request runs.
const visitDatePrereq = [{ listen: 'prerequest', script: { type: 'text/javascript', exec: ['const d = new Date(Date.now() + 3 * 86400000);', 'pm.collectionVariables.set("visitDate", d.toISOString().slice(0, 10));'] } }];

const bookVisit = req('Request a visit (buyer)', 'POST', '/bookings', { tests: saveVar('bookingId'), body: { propertyId: '{{propertyId}}', visitDate: '{{visitDate}}', visitTime: '11:00', message: 'Requesting a visit from Postman.' } });
bookVisit.event.push(...visitDatePrereq);

const multipart = {
  name: 'Create property (multipart, optional image)',
  request: {
    method: 'POST',
    header: [],
    url: { raw: '{{baseUrl}}/properties', host: ['{{baseUrl}}'], path: ['properties'] },
    description: 'Choose a JPEG/PNG/WebP file in the "images" field to test uploads. Without a file the property is created without photos.',
    body: { mode: 'formdata', formdata: [
      { key: 'title', value: 'Studio Apartment created with form data', type: 'text' },
      { key: 'description', value: 'Studio apartment created via multipart form data to test image uploads.', type: 'text' },
      { key: 'propertyType', value: 'studio', type: 'text' },
      { key: 'listingType', value: 'rent', type: 'text' },
      { key: 'price', value: '15000', type: 'text' },
      { key: 'address', value: 'Rajpur Road', type: 'text' },
      { key: 'city', value: 'Dehradun', type: 'text' },
      { key: 'state', value: 'Uttarakhand', type: 'text' },
      { key: 'area', value: '420', type: 'text' },
      { key: 'bedrooms', value: '1', type: 'text' },
      { key: 'bathrooms', value: '1', type: 'text' },
      { key: 'amenities', value: '["Parking","Power Backup"]', type: 'text' },
      { key: 'images', type: 'file', src: [], disabled: true }
    ] }
  },
  event: [{ listen: 'test', script: { type: 'text/javascript', exec: [ok2xx] } }]
};

const collection = {
  info: {
    name: 'UrbanNest API',
    description: 'REST API for UrbanNest - Smart Property Management System.\n\nRun `npm run seed` and `npm start` first. The folders run in order (Collection Runner / newman): login requests store the JWT in the `token` variable, which every request sends as a Bearer token.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
  },
  auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] },
  variable: ['token', 'propertyId', 'bookingId', 'reportId', 'userId', 'visitDate'].map((key) => ({ key, value: '' }))
    .concat([{ key: 'baseUrl', value: 'http://localhost:3000/api' }]),
  item: [
    { name: '1. Auth', item: [
      req('Register buyer', 'POST', '/auth/register', { noauth: true, tests: [expect(201)], body: { name: 'Postman Buyer', email: 'postman.buyer.{{$timestamp}}@example.com', password: 'Postman123', role: 'buyer' } }),
      req('Register seller', 'POST', '/auth/register', { noauth: true, tests: [expect(201)], body: { name: 'Postman Seller', email: 'postman.seller.{{$timestamp}}@example.com', password: 'Postman123', phone: '9876512346', role: 'seller' } }),
      req('Register with invalid data (422)', 'POST', '/auth/register', { noauth: true, tests: [expect(422)], body: { name: 'A', email: 'not-an-email', password: 'short', role: 'buyer' } }),
      req('Register duplicate email (409)', 'POST', '/auth/register', { noauth: true, tests: [expect(409)], body: { name: 'Duplicate', email: 'aarav.sharma@example.com', password: 'Postman123', role: 'buyer' } }),
      req('Login with NoSQL injection payload (422)', 'POST', '/auth/login', { noauth: true, tests: [expect(422)], body: { email: { $gt: '' }, password: 'x' } }),
      req('Login with wrong password (401)', 'POST', '/auth/login', { noauth: true, tests: [expect(401)], body: { email: 'aarav.sharma@example.com', password: 'Wrong1234' } }),
      loginBuyer(),
      req('Current user', 'GET', '/auth/me'),
      req('Session (returns user:null for guests)', 'GET', '/auth/session', { noauth: true }),
      req('Logout (clears cookie)', 'POST', '/auth/logout')
    ] },
    { name: '2. Users (buyer)', item: [
      req('My profile', 'GET', '/users/me'),
      req('Update profile', 'PATCH', '/users/me', { body: { name: 'Aarav Sharma', phone: '9812302001' } }),
      req('Change password with wrong current password (422)', 'PATCH', '/users/me/password', { tests: [expect(422)], body: { currentPassword: 'Wrong1234', newPassword: 'NewPass123' } }),
      req('Dashboard statistics', 'GET', '/users/me/dashboard')
    ] },
    { name: '3. Properties (public)', item: [
      req('Search: filters, sort, pagination', 'GET', '/properties?city=Bengaluru&listingType=sale&minPrice=5000000&bedrooms=3&sort=price_desc&page=1&limit=12', { noauth: true }),
      req('Text search', 'GET', '/properties?q=bandra', { noauth: true }),
      req('Rentals, cheapest first', 'GET', '/properties?listingType=rent&sort=price_asc', { noauth: true }),
      req('Summary (cities and types)', 'GET', '/properties/summary', { noauth: true }),
      req('Form metadata', 'GET', '/properties/meta', { noauth: true }),
      req('Invalid id (404)', 'GET', '/properties/not-an-id', { noauth: true, tests: [expect(404)] })
    ] },
    { name: '4. Properties (seller)', item: [
      req('Create property as buyer (403)', 'POST', '/properties', { tests: [expect(403)], body: { title: 'Should not be created' } }),
      loginSeller(),
      req('My properties', 'GET', '/properties/mine'),
      req('Create property (JSON)', 'POST', '/properties', { tests: saveVar('propertyId'), body: { title: '2 BHK Apartment created from Postman', description: 'Two bedroom apartment created through the Postman collection to test the API.', propertyType: 'apartment', listingType: 'sale', price: 8500000, address: 'Sector 50', city: 'Noida', state: 'Uttar Pradesh', latitude: 28.57, longitude: 77.36, area: 1100, bedrooms: 2, bathrooms: 2, amenities: ['Parking', 'Lift'] } }),
      multipart,
      req('Create property with invalid data (422)', 'POST', '/properties', { tests: [expect(422)], body: { title: 'Short', price: -1 } }),
      req('Property details', 'GET', '/properties/{{propertyId}}'),
      req('Update property', 'PATCH', '/properties/{{propertyId}}', { body: { price: 8900000, amenities: ['Parking', 'Lift', 'Gym'] } }),
      req('Unpublish', 'PATCH', '/properties/{{propertyId}}/status', { body: { status: 'inactive' } }),
      req('Publish', 'PATCH', '/properties/{{propertyId}}/status', { body: { status: 'active' } })
    ] },
    { name: '5. Favourites (buyer)', item: [
      loginBuyer(),
      req('Add favourite', 'POST', '/favourites', { tests: [expect(201)], body: { propertyId: '{{propertyId}}' } }),
      req('Add again (idempotent, 200)', 'POST', '/favourites', { tests: [expect(200)], body: { propertyId: '{{propertyId}}' } }),
      req('List favourites', 'GET', '/favourites'),
      req('Favourite ids', 'GET', '/favourites/ids'),
      req('Remove favourite', 'DELETE', '/favourites/{{propertyId}}')
    ] },
    { name: '6. Bookings', item: [
      bookVisit,
      req('Duplicate request (409)', 'POST', '/bookings', { tests: [expect(409)], body: { propertyId: '{{propertyId}}', visitDate: '{{visitDate}}', visitTime: '12:00' } }),
      req('My bookings (buyer)', 'GET', '/bookings/mine'),
      loginSeller(),
      req('Received bookings (seller)', 'GET', '/bookings/received?status=pending'),
      req('Accept booking (seller)', 'PATCH', '/bookings/{{bookingId}}/status', { body: { status: 'accepted', sellerNote: 'Confirmed, see you then.' } }),
      req('Mark completed before visit date (400)', 'PATCH', '/bookings/{{bookingId}}/status', { tests: [expect(400)], body: { status: 'completed' } }),
      loginBuyer(),
      req('Cancel booking (buyer)', 'PATCH', '/bookings/{{bookingId}}/cancel')
    ] },
    { name: '7. Fraud reports (buyer)', item: [
      req('Allowed reasons', 'GET', '/reports/reasons', { noauth: true }),
      req('Report listing', 'POST', '/reports', { tests: saveVar('reportId'), body: { propertyId: '{{propertyId}}', reason: 'suspected-scam', description: 'Seller asked for an advance payment before the visit.' } }),
      req('Report again (409)', 'POST', '/reports', { tests: [expect(409)], body: { propertyId: '{{propertyId}}', reason: 'fake-listing' } }),
      req('My reports', 'GET', '/reports/mine'),
      req('Admin API as buyer (403)', 'GET', '/admin/stats', { tests: [expect(403)] })
    ] },
    { name: '8. Admin', item: [
      (() => {
        // An explicit invalid Bearer token (Postman keeps cookies between requests, so "no auth" would still send the session cookie).
        const r = req('Admin API with an invalid token (401)', 'GET', '/admin/stats', { noauth: true, tests: [expect(401)] });
        r.request.header.push({ key: 'Authorization', value: 'Bearer invalid.token.value' });
        return r;
      })(),
      loginAdmin(),
      req('Platform statistics', 'GET', '/admin/stats'),
      req('Users (sellers)', 'GET', '/admin/users?role=seller&q=karan', { tests: saveVar('userId', 'r.data[0]._id') }),
      req('Suspend user', 'PATCH', '/admin/users/{{userId}}/status', { body: { status: 'suspended' } }),
      req('Reactivate user', 'PATCH', '/admin/users/{{userId}}/status', { body: { status: 'active' } }),
      req('Properties', 'GET', '/admin/properties?status=active'),
      req('Pending fraud reports', 'GET', '/admin/reports?status=pending'),
      req('Resolve report and remove listing', 'PATCH', '/admin/reports/{{reportId}}', { body: { status: 'resolved', adminNotes: 'Confirmed scam, listing removed.', removeListing: true } }),
      req('Review the same report again (400)', 'PATCH', '/admin/reports/{{reportId}}', { tests: [expect(400)], body: { status: 'dismissed' } }),
      req('Restore listing', 'PATCH', '/admin/properties/{{propertyId}}/status', { body: { status: 'active' } }),
      req('Bookings', 'GET', '/admin/bookings?status=cancelled')
    ] },
    { name: '9. Clean up (seller)', item: [
      loginSeller(),
      req('Delete property', 'DELETE', '/properties/{{propertyId}}'),
      req('Deleted property is gone (404)', 'GET', '/properties/{{propertyId}}', { noauth: true, tests: [expect(404)] })
    ] },
    { name: 'Health', item: [req('Health check', 'GET', '/health', { noauth: true })] }
  ]
};

const out = path.join(__dirname, '..', '..', 'documentation', 'UrbanNest.postman_collection.json');
fs.writeFileSync(out, `${JSON.stringify(collection, null, 2)}\n`);
console.log(`[postman] ${collection.item.reduce((n, f) => n + f.item.length, 0)} requests -> ${path.relative(process.cwd(), out)}`);
