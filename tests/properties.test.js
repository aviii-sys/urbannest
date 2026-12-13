const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startDb, stopDb, clearDb, api, register, createProperty, validProperty, PNG_1X1 } = require('./helpers');

before(startDb);
after(stopDb);
beforeEach(clearDb);

describe('Properties: CRUD, ownership and search', () => {
  test('only sellers can create properties', async () => {
    const buyer = await register('buyer');
    assert.equal((await api().post('/api/properties').send(validProperty())).status, 401);
    assert.equal((await api().post('/api/properties').set(buyer.auth).send(validProperty())).status, 403);
  });

  test('validates property input', async () => {
    const seller = await register('seller');
    const res = await api().post('/api/properties').set(seller.auth).send({ title: 'Short', price: -5, propertyType: 'castle' });
    assert.equal(res.status, 422);
    const fields = res.body.errors.map((e) => e.field);
    for (const f of ['title', 'description', 'propertyType', 'listingType', 'price', 'address', 'city', 'state', 'area']) {
      assert.ok(fields.includes(f), `expected error for ${f}`);
    }
  });

  test('creates a property with an uploaded image (multipart)', async () => {
    const seller = await register('seller');
    const p = validProperty();
    const req = api().post('/api/properties').set(seller.auth);
    Object.entries(p).forEach(([k, val]) => req.field(k, Array.isArray(val) ? JSON.stringify(val) : String(val)));
    const res = await req.attach('images', PNG_1X1, { filename: 'photo.png', contentType: 'image/png' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.images.length, 1);
    assert.match(res.body.data.images[0], /^\/uploads\/[\w-]+\.png$/);
    assert.deepEqual(res.body.data.amenities, ['Parking', 'Lift']);
    assert.ok(fs.existsSync(path.join(process.env.UPLOAD_DIR, path.basename(res.body.data.images[0]))));
  });

  test('rejects files that are not real images', async () => {
    const seller = await register('seller');
    const req = api().post('/api/properties').set(seller.auth);
    Object.entries(validProperty()).forEach(([k, val]) => req.field(k, Array.isArray(val) ? JSON.stringify(val) : String(val)));
    const res = await req.attach('images', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.png', contentType: 'image/png' });
    assert.equal(res.status, 422);
    assert.equal(fs.readdirSync(process.env.UPLOAD_DIR).filter((f) => f.endsWith('.png') && fs.readFileSync(path.join(process.env.UPLOAD_DIR, f)).includes('script')).length, 0);
  });

  test('a seller cannot modify another seller\'s property', async () => {
    const owner = await register('seller');
    const other = await register('seller');
    const prop = await createProperty(owner);
    assert.equal((await api().patch(`/api/properties/${prop._id}`).set(other.auth).send({ price: 100000 })).status, 403);
    assert.equal((await api().patch(`/api/properties/${prop._id}/status`).set(other.auth).send({ status: 'inactive' })).status, 403);
    assert.equal((await api().delete(`/api/properties/${prop._id}`).set(other.auth)).status, 403);
  });

  test('owner can update, unpublish, republish and delete', async () => {
    const seller = await register('seller');
    const prop = await createProperty(seller);

    const upd = await api().patch(`/api/properties/${prop._id}`).set(seller.auth).send({ price: 13500000, title: 'Updated 3 BHK Apartment Title' });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.data.price, 13500000);

    await api().patch(`/api/properties/${prop._id}/status`).set(seller.auth).send({ status: 'inactive' }).expect(200);
    assert.equal((await api().get(`/api/properties/${prop._id}`)).status, 404, 'unpublished listing hidden from public');
    assert.equal((await api().get(`/api/properties/${prop._id}`).set(seller.auth)).status, 200, 'owner can still see it');
    assert.equal((await api().get('/api/properties')).body.pagination.total, 0);

    await api().patch(`/api/properties/${prop._id}/status`).set(seller.auth).send({ status: 'active' }).expect(200);
    const mine = await api().get('/api/properties/mine').set(seller.auth);
    assert.equal(mine.body.data.length, 1);

    await api().delete(`/api/properties/${prop._id}`).set(seller.auth).expect(200);
    assert.equal((await api().get(`/api/properties/${prop._id}`)).status, 404);
  });

  test('search, filters, sorting and pagination', async () => {
    const seller = await register('seller');
    await createProperty(seller, { title: 'Sea View Apartment in Bandra West', city: 'Mumbai', price: 50000000, bedrooms: 3 });
    await createProperty(seller, { title: 'Budget Studio near Hinjewadi Phase 1', city: 'Pune', price: 22000, listingType: 'rent', propertyType: 'studio', bedrooms: 1, bathrooms: 1 });
    await createProperty(seller, { title: 'Hill View Villa on Rajpur Road', city: 'Dehradun', price: 24000000, propertyType: 'villa', bedrooms: 4, bathrooms: 4 });

    const get = (q) => api().get('/api/properties').query(q).then((r) => r.body);
    assert.equal((await get({ q: 'bandra' })).data.length, 1);
    assert.equal((await get({ city: 'pune' })).data.length, 1);
    assert.equal((await get({ listingType: 'rent' })).data.length, 1);
    assert.equal((await get({ propertyType: 'villa' })).data[0].city, 'Dehradun');
    assert.equal((await get({ minPrice: 1000000, maxPrice: 30000000 })).data.length, 1);
    assert.equal((await get({ bedrooms: 3 })).data.length, 2);
    assert.equal((await get({ bathrooms: 4 })).data.length, 1);

    const asc = (await get({ sort: 'price_asc' })).data.map((p) => p.price);
    assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
    const desc = (await get({ sort: 'price_desc' })).data.map((p) => p.price);
    assert.deepEqual(desc, [...desc].sort((a, b) => b - a));

    const page = await get({ limit: 2, page: 2 });
    assert.equal(page.data.length, 1);
    assert.deepEqual(page.pagination, { page: 2, limit: 2, total: 3, pages: 2 });

    const summary = (await api().get('/api/properties/summary')).body.data;
    assert.equal(summary.total, 3);
    assert.equal(summary.cities.length, 3);
  });

  test('regex characters in search are treated literally', async () => {
    const seller = await register('seller');
    await createProperty(seller);
    const res = await api().get('/api/properties').query({ q: '.*' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 0);
  });

  test('invalid ids return 404, not a server error', async () => {
    assert.equal((await api().get('/api/properties/not-an-id')).status, 404);
    assert.equal((await api().get('/api/properties/64b7f0000000000000000000')).status, 404);
  });
});
