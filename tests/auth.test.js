const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, clearDb, api, register, createAdmin } = require('./helpers');
const User = require('../models/User');

before(startDb);
after(stopDb);
beforeEach(clearDb);

describe('Authentication', () => {
  test('registers a buyer, hashes the password and sets an httpOnly cookie', async () => {
    const res = await api().post('/api/auth/register').send({
      name: 'Asha Rao', email: 'Asha@Example.com', password: 'Secret123', role: 'buyer'
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'asha@example.com');
    assert.equal(res.body.data.redirect, '/buyer');
    assert.equal(res.body.data.user.password, undefined, 'password hash must never be returned');
    const cookie = res.headers['set-cookie'].join(';');
    assert.match(cookie, /un_token=/);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    assert.notEqual(stored.password, 'Secret123');
    assert.match(stored.password, /^\$2[aby]\$/);
  });

  test('rejects duplicate emails with 409', async () => {
    await register('buyer', { email: 'dup@example.com' });
    const res = await api().post('/api/auth/register').send({ name: 'Second', email: 'DUP@example.com', password: 'Secret123', role: 'buyer' });
    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  test('validates input and returns field errors with 422', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'A', email: 'not-an-email', password: 'short', role: 'buyer' });
    assert.equal(res.status, 422);
    const fields = res.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  test('requires a phone number for sellers', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Seller', email: 's@example.com', password: 'Secret123', role: 'seller' });
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.some((e) => e.field === 'phone'));
  });

  test('does not allow registering as admin', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Mallory', email: 'm@example.com', password: 'Secret123', role: 'admin' });
    assert.equal(res.status, 422);
    assert.equal(await User.countDocuments({ role: 'admin' }), 0);
  });

  test('logs in with correct credentials and rejects wrong ones', async () => {
    const seller = await register('seller', { email: 'login@example.com' });
    const ok = await api().post('/api/auth/login').send({ email: 'login@example.com', password: seller.password });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.redirect, '/seller');

    const bad = await api().post('/api/auth/login').send({ email: 'login@example.com', password: 'WrongPass1' });
    assert.equal(bad.status, 401);
    const unknown = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass1' });
    assert.equal(unknown.status, 401);
    assert.equal(bad.body.message, unknown.body.message, 'same message for unknown email and wrong password');
  });

  test('/me requires a valid token; /session returns null for guests', async () => {
    assert.equal((await api().get('/api/auth/me')).status, 401);
    assert.equal((await api().get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt')).status, 401);
    const guest = await api().get('/api/auth/session');
    assert.equal(guest.status, 200);
    assert.equal(guest.body.data.user, null);

    const buyer = await register('buyer');
    const me = await api().get('/api/auth/me').set(buyer.auth);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.role, 'buyer');
  });

  test('cookie session works and logout clears it', async () => {
    const agent = require('supertest').agent(require('../app'));
    await agent.post('/api/auth/register').send({ name: 'Cookie User', email: 'cookie@example.com', password: 'Secret123', role: 'buyer' });
    assert.equal((await agent.get('/api/auth/me')).status, 200);
    await agent.post('/api/auth/logout');
    assert.equal((await agent.get('/api/auth/me')).status, 401);
  });

  test('suspended users cannot log in and existing tokens stop working', async () => {
    const buyer = await register('buyer', { email: 'sus@example.com' });
    const admin = await createAdmin();
    const res = await api().patch(`/api/admin/users/${buyer.user._id}/status`).set(admin.auth).send({ status: 'suspended' });
    assert.equal(res.status, 200);

    assert.equal((await api().get('/api/auth/me').set(buyer.auth)).status, 403);
    assert.equal((await api().post('/api/auth/login').send({ email: 'sus@example.com', password: buyer.password })).status, 403);
  });

  test('updates profile and changes password', async () => {
    const buyer = await register('buyer', { email: 'prof@example.com' });
    const up = await api().patch('/api/users/me').set(buyer.auth).send({ name: 'New Name', phone: '9123456780' });
    assert.equal(up.status, 200);
    assert.equal(up.body.data.name, 'New Name');

    const wrong = await api().patch('/api/users/me/password').set(buyer.auth).send({ currentPassword: 'nope', newPassword: 'Another123' });
    assert.equal(wrong.status, 422);
    const ok = await api().patch('/api/users/me/password').set(buyer.auth).send({ currentPassword: buyer.password, newPassword: 'Another123' });
    assert.equal(ok.status, 200);
    assert.equal((await api().post('/api/auth/login').send({ email: 'prof@example.com', password: 'Another123' })).status, 200);
  });
});
