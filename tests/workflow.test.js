const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, clearDb, api, register, createAdmin, createProperty, dayFromToday } = require('./helpers');

before(startDb);
after(stopDb);
beforeEach(clearDb);

describe('Favourites', () => {
  test('save, prevent duplicates, list and remove', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const prop = await createProperty(seller);

    const first = await api().post('/api/favourites').set(buyer.auth).send({ propertyId: prop._id });
    assert.equal(first.status, 201);
    const again = await api().post('/api/favourites').set(buyer.auth).send({ propertyId: prop._id });
    assert.equal(again.status, 200, 'second save is idempotent');

    const list = await api().get('/api/favourites').set(buyer.auth);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].property.title, prop.title);

    assert.equal((await api().delete(`/api/favourites/${prop._id}`).set(buyer.auth)).status, 200);
    assert.equal((await api().delete(`/api/favourites/${prop._id}`).set(buyer.auth)).status, 404);
  });

  test('sellers cannot use favourites', async () => {
    const seller = await register('seller');
    assert.equal((await api().get('/api/favourites').set(seller.auth)).status, 403);
  });
});

describe('Bookings', () => {
  test('full lifecycle: request, duplicate check, accept, complete rules, cancel', async () => {
    const seller = await register('seller');
    const other = await register('seller');
    const buyer = await register('buyer');
    const prop = await createProperty(seller);

    const bad = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: prop._id, visitDate: dayFromToday(-1), visitTime: '08:00' });
    assert.equal(bad.status, 422);
    assert.deepEqual(bad.body.errors.map((e) => e.field).sort(), ['visitDate', 'visitTime']);

    const created = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: prop._id, visitDate: dayFromToday(3), visitTime: '11:30', message: 'Weekend visit' });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.status, 'pending');
    assert.equal(created.body.data.seller, seller.user._id);
    const id = created.body.data._id;

    const dup = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: prop._id, visitDate: dayFromToday(4), visitTime: '12:00' });
    assert.equal(dup.status, 409);

    // Seller contact hidden until accepted
    let mine = await api().get('/api/bookings/mine').set(buyer.auth);
    assert.equal(mine.body.data[0].seller.phone, undefined);

    assert.equal((await api().patch(`/api/bookings/${id}/status`).set(other.auth).send({ status: 'accepted' })).status, 403, 'only the property owner can respond');
    assert.equal((await api().patch(`/api/bookings/${id}/status`).set(seller.auth).send({ status: 'completed' })).status, 400, 'cannot complete a pending booking');

    const accepted = await api().patch(`/api/bookings/${id}/status`).set(seller.auth).send({ status: 'accepted', sellerNote: 'See you then' });
    assert.equal(accepted.status, 200);
    mine = await api().get('/api/bookings/mine').set(buyer.auth);
    assert.equal(mine.body.data[0].seller.phone, seller.user.phone);

    assert.equal((await api().patch(`/api/bookings/${id}/status`).set(seller.auth).send({ status: 'completed' })).status, 400, 'cannot complete before the visit date');

    const received = await api().get('/api/bookings/received').set(seller.auth);
    assert.equal(received.body.data.length, 1);
    assert.equal(received.body.data[0].buyer.email, buyer.user.email);

    assert.equal((await api().patch(`/api/bookings/${id}/cancel`).set(seller.auth)).status, 403, 'sellers use the status route');
    const cancelled = await api().patch(`/api/bookings/${id}/cancel`).set(buyer.auth);
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.status, 'cancelled');
    assert.equal((await api().patch(`/api/bookings/${id}/cancel`).set(buyer.auth)).status, 400, 'cannot cancel twice');
  });

  test('cannot book an unpublished property', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const prop = await createProperty(seller, { status: 'inactive' });
    const res = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: prop._id, visitDate: dayFromToday(2), visitTime: '10:00' });
    assert.equal(res.status, 404);
  });
});

describe('Fraud reports and administration', () => {
  test('buyer reports a listing, admin resolves it and removes the listing', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const buyer2 = await register('buyer');
    const admin = await createAdmin();
    const prop = await createProperty(seller);

    const r1 = await api().post('/api/reports').set(buyer.auth).send({ propertyId: prop._id, reason: 'suspected-scam', description: 'Asks for advance payment' });
    assert.equal(r1.status, 201);
    assert.equal((await api().post('/api/reports').set(buyer.auth).send({ propertyId: prop._id, reason: 'fake-listing' })).status, 409);
    assert.equal((await api().post('/api/reports').set(buyer2.auth).send({ propertyId: prop._id, reason: 'other' })).status, 422, '"other" needs a description');
    await api().post('/api/reports').set(buyer2.auth).send({ propertyId: prop._id, reason: 'incorrect-price' }).expect(201);
    assert.equal((await api().post('/api/reports').set(seller.auth).send({ propertyId: prop._id, reason: 'fake-listing' })).status, 403);

    // Non-admins cannot reach admin APIs
    for (const who of [buyer, seller]) assert.equal((await api().get('/api/admin/reports').set(who.auth)).status, 403);

    const pending = await api().get('/api/admin/reports').query({ status: 'pending' }).set(admin.auth);
    assert.equal(pending.body.data.length, 2);

    const reviewed = await api().patch(`/api/admin/reports/${r1.body.data._id}`).set(admin.auth).send({ status: 'resolved', adminNotes: 'Confirmed scam', removeListing: true });
    assert.equal(reviewed.status, 200);
    assert.equal((await api().get(`/api/properties/${prop._id}`)).status, 404, 'removed listing hidden');
    assert.equal((await api().patch(`/api/properties/${prop._id}/status`).set(seller.auth).send({ status: 'active' })).status, 403, 'seller cannot republish');

    const after = await api().get('/api/admin/reports').query({ status: 'pending' }).set(admin.auth);
    assert.equal(after.body.data.length, 0, 'other reports on the same listing are closed');
    const mine = await api().get('/api/reports/mine').set(buyer.auth);
    assert.equal(mine.body.data[0].status, 'resolved');
    assert.equal(mine.body.data[0].adminNotes, 'Confirmed scam');
  });

  test('admin statistics are computed from the database', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    await register('buyer');
    const admin = await createAdmin();
    const prop = await createProperty(seller);
    await createProperty(seller, { status: 'inactive' });
    await api().post('/api/bookings').set(buyer.auth).send({ propertyId: prop._id, visitDate: dayFromToday(1), visitTime: '10:00' }).expect(201);
    await api().post('/api/reports').set(buyer.auth).send({ propertyId: prop._id, reason: 'fake-listing' }).expect(201);

    const { data } = (await api().get('/api/admin/stats').set(admin.auth)).body;
    assert.deepEqual(data.users, { total: 4, buyers: 2, sellers: 1, admins: 1, suspended: 0 });
    assert.equal(data.properties.total, 2);
    assert.equal(data.properties.active, 1);
    assert.equal(data.properties.inactive, 1);
    assert.equal(data.bookings.total, 1);
    assert.equal(data.reports.pending, 1);
    assert.ok(data.recentActivity.length >= 4);
  });

  test('suspending a seller hides their listings; admins cannot be suspended', async () => {
    const seller = await register('seller');
    const admin = await createAdmin();
    const prop = await createProperty(seller);
    await api().patch(`/api/admin/users/${seller.user._id}/status`).set(admin.auth).send({ status: 'suspended' }).expect(200);
    assert.equal((await api().get('/api/properties')).body.pagination.total, 0);
    assert.equal((await api().get(`/api/properties/${prop._id}`)).status, 404);
    assert.equal((await api().patch(`/api/admin/users/${admin.user._id}/status`).set(admin.auth).send({ status: 'suspended' })).status, 400);

    const users = await api().get('/api/admin/users').query({ role: 'seller' }).set(admin.auth);
    assert.equal(users.body.data[0].status, 'suspended');
    assert.equal(users.body.data[0].password, undefined);
  });
});
