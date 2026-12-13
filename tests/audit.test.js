/**
 * Regression tests added during the technical audit: access control on every
 * protected route, cross-seller ownership, duplicate prevention under
 * concurrency, and the issues fixed in the audit (seller contact privacy,
 * hidden suspended sellers, sessions after a password change, amenity
 * validation, admin restore rules, favourite availability).
 */
const { describe, test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const {
  startDb, stopDb, clearDb, api, register, createAdmin, createProperty, dayFromToday
} = require('./helpers');
const User = require('../models/User');
const Favourite = require('../models/Favourite');
const Booking = require('../models/Booking');

before(startDb);
after(stopDb);
beforeEach(clearDb);

const fakeId = () => new mongoose.Types.ObjectId().toString();

describe('Access control matrix', () => {
  // [method, path, rolesAllowed]
  const ROUTES = [
    ['get', '/api/auth/me', ['buyer', 'seller', 'admin']],
    ['get', '/api/users/me', ['buyer', 'seller', 'admin']],
    ['patch', '/api/users/me', ['buyer', 'seller', 'admin']],
    ['patch', '/api/users/me/password', ['buyer', 'seller', 'admin']],
    ['get', '/api/users/me/dashboard', ['buyer', 'seller', 'admin']],
    ['get', '/api/properties/mine', ['seller']],
    ['get', '/api/properties/mine/:id', ['seller']],
    ['post', '/api/properties', ['seller']],
    ['patch', '/api/properties/:id', ['seller']],
    ['patch', '/api/properties/:id/status', ['seller']],
    ['delete', '/api/properties/:id', ['seller']],
    ['post', '/api/bookings', ['buyer']],
    ['get', '/api/bookings/mine', ['buyer']],
    ['patch', '/api/bookings/:id/cancel', ['buyer']],
    ['get', '/api/bookings/received', ['seller']],
    ['patch', '/api/bookings/:id/status', ['seller']],
    ['get', '/api/favourites', ['buyer']],
    ['get', '/api/favourites/ids', ['buyer']],
    ['post', '/api/favourites', ['buyer']],
    ['delete', '/api/favourites/:id', ['buyer']],
    ['post', '/api/reports', ['buyer']],
    ['get', '/api/reports/mine', ['buyer']],
    ['get', '/api/admin/stats', ['admin']],
    ['get', '/api/admin/users', ['admin']],
    ['patch', '/api/admin/users/:id/status', ['admin']],
    ['get', '/api/admin/properties', ['admin']],
    ['patch', '/api/admin/properties/:id/status', ['admin']],
    ['get', '/api/admin/reports', ['admin']],
    ['patch', '/api/admin/reports/:id', ['admin']],
    ['get', '/api/admin/bookings', ['admin']]
  ];

  test('every protected route returns 401 without a token and 403 for the wrong role', async () => {
    const users = { buyer: await register('buyer'), seller: await register('seller'), admin: await createAdmin() };
    for (const [method, path, allowed] of ROUTES) {
      const url = path.replace(':id', fakeId());
      const anon = await api()[method](url).send({});
      assert.equal(anon.status, 401, `${method.toUpperCase()} ${path} without a token should be 401, got ${anon.status}`);

      for (const role of ['buyer', 'seller', 'admin']) {
        const res = await api()[method](url).set(users[role].auth).send({});
        if (allowed.includes(role)) {
          assert.notEqual(res.status, 401, `${role} ${method.toUpperCase()} ${path} should be authenticated`);
          assert.notEqual(res.status, 403, `${role} ${method.toUpperCase()} ${path} should be allowed (got 403: ${res.body.message})`);
        } else {
          assert.equal(res.status, 403, `${role} ${method.toUpperCase()} ${path} should be 403, got ${res.status}`);
        }
      }
    }
  });

  test('a forged token signed with another secret is rejected', async () => {
    const jwt = require('jsonwebtoken');
    const buyer = await register('buyer');
    const forged = jwt.sign({ sub: buyer.user._id, role: 'admin' }, 'x'.repeat(40));
    const res = await api().get('/api/admin/stats').set('Authorization', `Bearer ${forged}`);
    assert.equal(res.status, 401);
  });

  test('a token whose role claim says admin does not grant admin access (role is read from the database)', async () => {
    const jwt = require('jsonwebtoken');
    const config = require('../config/env');
    const buyer = await register('buyer');
    const elevated = jwt.sign({ sub: buyer.user._id, role: 'admin' }, config.jwtSecret, { algorithm: 'HS256' });
    const res = await api().get('/api/admin/stats').set('Authorization', `Bearer ${elevated}`);
    assert.equal(res.status, 403);
  });
});

describe('Ownership between sellers', () => {
  test('a seller cannot read, edit, publish, delete or answer bookings of another seller\'s listing', async () => {
    const owner = await register('seller');
    const other = await register('seller');
    const buyer = await register('buyer');
    const p = await createProperty(owner);
    const booking = await api().post('/api/bookings').set(buyer.auth)
      .send({ propertyId: p._id, visitDate: dayFromToday(2), visitTime: '11:00' });
    assert.equal(booking.status, 201);

    const checks = [
      await api().get(`/api/properties/mine/${p._id}`).set(other.auth),
      await api().patch(`/api/properties/${p._id}`).set(other.auth).send({ price: 2000000 }),
      await api().patch(`/api/properties/${p._id}/status`).set(other.auth).send({ status: 'inactive' }),
      await api().delete(`/api/properties/${p._id}`).set(other.auth),
      await api().patch(`/api/bookings/${booking.body.data._id}/status`).set(other.auth).send({ status: 'accepted' })
    ];
    checks.forEach((res) => assert.equal(res.status, 403, res.body.message));

    const mine = await api().get('/api/properties/mine').set(other.auth);
    assert.equal(mine.body.data.length, 0);
    const received = await api().get('/api/bookings/received').set(other.auth);
    assert.equal(received.body.data.length, 0);

    // The listing is unchanged.
    const still = await api().get(`/api/properties/${p._id}`);
    assert.equal(still.body.data.property.price, p.price);
  });

  test('a buyer cannot cancel another buyer\'s booking', async () => {
    const seller = await register('seller');
    const b1 = await register('buyer');
    const b2 = await register('buyer');
    const p = await createProperty(seller);
    const bk = await api().post('/api/bookings').set(b1.auth).send({ propertyId: p._id, visitDate: dayFromToday(3), visitTime: '10:00' });
    const res = await api().patch(`/api/bookings/${bk.body.data._id}/cancel`).set(b2.auth);
    assert.equal(res.status, 403);
  });
});

describe('Booking decisions reach the buyer', () => {
  test('seller rejects one request and accepts another; the buyer sees both outcomes', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const p1 = await createProperty(seller, { title: 'First listing for decisions' });
    const p2 = await createProperty(seller, { title: 'Second listing for decisions' });
    const b1 = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: p1._id, visitDate: dayFromToday(2), visitTime: '10:30' });
    const b2 = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: p2._id, visitDate: dayFromToday(3), visitTime: '16:00' });

    const rej = await api().patch(`/api/bookings/${b1.body.data._id}/status`).set(seller.auth).send({ status: 'rejected', sellerNote: 'Already let out' });
    assert.equal(rej.status, 200);
    assert.equal((await api().patch(`/api/bookings/${b1.body.data._id}/status`).set(seller.auth).send({ status: 'accepted' })).status, 400, 'a rejected booking is final');
    await api().patch(`/api/bookings/${b2.body.data._id}/status`).set(seller.auth).send({ status: 'accepted' });

    const mine = (await api().get('/api/bookings/mine').set(buyer.auth)).body.data;
    const r = mine.find((b) => b._id === b1.body.data._id);
    const a = mine.find((b) => b._id === b2.body.data._id);
    assert.equal(r.status, 'rejected');
    assert.equal(r.sellerNote, 'Already let out');
    assert.equal(r.seller.phone, undefined, 'no contact details after a rejection');
    assert.equal(a.status, 'accepted');
    assert.equal(a.seller.phone, seller.user.phone);

    // After a rejection the buyer may request a new visit for the same listing.
    const again = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: p1._id, visitDate: dayFromToday(5), visitTime: '11:00' });
    assert.equal(again.status, 201);
  });
});

describe('Duplicate records under concurrent requests', () => {
  test('parallel favourite requests store one record', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const p = await createProperty(seller);
    const results = await Promise.all(Array.from({ length: 8 }, () =>
      api().post('/api/favourites').set(buyer.auth).send({ propertyId: p._id })));
    results.forEach((r) => assert.ok([200, 201, 409].includes(r.status), `unexpected ${r.status}`));
    assert.equal(await Favourite.countDocuments({ buyer: buyer.user._id, property: p._id }), 1);
  });

  test('parallel visit requests store one pending booking', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const p = await createProperty(seller);
    const body = { propertyId: p._id, visitDate: dayFromToday(4), visitTime: '12:00' };
    const results = await Promise.all(Array.from({ length: 6 }, () => api().post('/api/bookings').set(buyer.auth).send(body)));
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    results.filter((r) => r.status !== 201).forEach((r) => assert.equal(r.status, 409));
    assert.equal(await Booking.countDocuments({ buyer: buyer.user._id, property: p._id }), 1);
  });

  test('parallel registrations with one email create one account', async () => {
    const body = { name: 'Race Test', email: 'race@example.com', password: 'Passw0rd!', role: 'buyer' };
    const results = await Promise.all(Array.from({ length: 5 }, () => api().post('/api/auth/register').send(body)));
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    results.filter((r) => r.status !== 201).forEach((r) => assert.equal(r.status, 409));
    assert.equal(await User.countDocuments({ email: 'race@example.com' }), 1);
  });
});

describe('Issues fixed during the audit', () => {
  test('seller contact details are shared only with the owner, admins and buyers with an accepted visit', async () => {
    const seller = await register('seller');
    const otherSeller = await register('seller');
    const buyer = await register('buyer');
    const admin = await createAdmin();
    const p = await createProperty(seller);
    const contactOf = async (auth) => {
      const req = api().get(`/api/properties/${p._id}`);
      const res = auth ? await req.set(auth) : await req;
      assert.equal(res.status, 200);
      return { email: res.body.data.property.seller.email, phone: res.body.data.property.seller.phone, shared: res.body.data.context.contactShared };
    };

    for (const viewer of [null, buyer.auth, otherSeller.auth]) {
      const c = await contactOf(viewer);
      assert.equal(c.email, undefined);
      assert.equal(c.phone, undefined);
      assert.equal(c.shared, false);
    }
    assert.ok((await contactOf(seller.auth)).email);
    assert.ok((await contactOf(admin.auth)).email);

    // Pending visit: still hidden. Accepted visit: shared.
    const bk = await api().post('/api/bookings').set(buyer.auth).send({ propertyId: p._id, visitDate: dayFromToday(2), visitTime: '11:00' });
    assert.equal((await contactOf(buyer.auth)).email, undefined);
    await api().patch(`/api/bookings/${bk.body.data._id}/status`).set(seller.auth).send({ status: 'accepted' });
    const after = await contactOf(buyer.auth);
    assert.equal(after.email, seller.user.email);
    assert.equal(after.shared, true);
  });

  test('"similar properties" never include listings of suspended sellers', async () => {
    const good = await register('seller');
    const bad = await register('seller');
    const admin = await createAdmin();
    const p = await createProperty(good, { city: 'Nashik' });
    const hidden = await createProperty(bad, { city: 'Nashik', title: 'Listing of a suspended seller' });
    await api().patch(`/api/admin/users/${bad.user._id}/status`).set(admin.auth).send({ status: 'suspended' });
    const res = await api().get(`/api/properties/${p._id}`);
    assert.ok(!res.body.data.similar.some((s) => s._id === hidden._id));
  });

  test('changing the password signs out other sessions but keeps the current one', async () => {
    const buyer = await register('buyer');
    const otherDevice = await api().post('/api/auth/login').send({ email: buyer.user.email, password: buyer.password });
    const otherAuth = { Authorization: `Bearer ${otherDevice.body.data.token}` };
    // jwt iat has one-second resolution; wait so the change happens strictly after both logins.
    await new Promise((r) => setTimeout(r, 1100));

    const change = await api().patch('/api/users/me/password').set(buyer.auth)
      .send({ currentPassword: buyer.password, newPassword: 'N3wPassword!' });
    assert.equal(change.status, 200);
    assert.match(change.headers['set-cookie'].join(';'), /un_token=/);

    assert.equal((await api().get('/api/auth/me').set(buyer.auth)).status, 401);
    assert.equal((await api().get('/api/auth/me').set(otherAuth)).status, 401);
    const fresh = { Authorization: `Bearer ${change.body.data.token}` };
    assert.equal((await api().get('/api/auth/me').set(fresh)).status, 200);
    const relogin = await api().post('/api/auth/login').send({ email: buyer.user.email, password: 'N3wPassword!' });
    assert.equal(relogin.status, 200);
    assert.equal(relogin.body.data.user.passwordChangedAt, undefined, 'internal field must not be exposed');
  });

  test('amenities must come from the allowed list', async () => {
    const seller = await register('seller');
    const res = await api().post('/api/properties').set(seller.auth).send({
      ...require('./helpers').validProperty(), amenities: ['Parking', 'Helipad']
    });
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.some((e) => e.field === 'amenities'));
  });

  test('an admin can restore only removed listings, not override a seller\'s unpublish', async () => {
    const seller = await register('seller');
    const admin = await createAdmin();
    const p = await createProperty(seller);
    await api().patch(`/api/properties/${p._id}/status`).set(seller.auth).send({ status: 'inactive' });
    const force = await api().patch(`/api/admin/properties/${p._id}/status`).set(admin.auth).send({ status: 'active' });
    assert.equal(force.status, 400);

    await api().patch(`/api/admin/properties/${p._id}/status`).set(admin.auth).send({ status: 'removed' });
    const again = await api().patch(`/api/admin/properties/${p._id}/status`).set(admin.auth).send({ status: 'removed' });
    assert.equal(again.status, 400);
    const restore = await api().patch(`/api/admin/properties/${p._id}/status`).set(admin.auth).send({ status: 'active' });
    assert.equal(restore.status, 200);
    assert.equal(restore.body.data.status, 'active');
  });

  test('saved listings report whether they can still be opened', async () => {
    const seller = await register('seller');
    const buyer = await register('buyer');
    const admin = await createAdmin();
    const p = await createProperty(seller);
    await api().post('/api/favourites').set(buyer.auth).send({ propertyId: p._id });
    let list = await api().get('/api/favourites').set(buyer.auth);
    assert.equal(list.body.data[0].property.available, true);
    assert.equal(list.body.data[0].property.seller, undefined, 'seller details are not part of the favourites payload');

    await api().patch(`/api/admin/users/${seller.user._id}/status`).set(admin.auth).send({ status: 'suspended' });
    list = await api().get('/api/favourites').set(buyer.auth);
    assert.equal(list.body.data[0].property.available, false);
  });
});
