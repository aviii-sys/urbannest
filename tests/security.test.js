const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, clearDb, api, register, createProperty } = require('./helpers');

before(startDb);
after(stopDb);
beforeEach(clearDb);

describe('Security', () => {
  test('NoSQL operator injection in login is rejected', async () => {
    await register('buyer', { email: 'victim@example.com' });
    const res = await api().post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    assert.equal(res.status, 422);
    assert.equal(res.body.data, undefined);
  });

  test('operator keys are stripped from bodies', async () => {
    const seller = await register('seller');
    const prop = await createProperty(seller);
    const res = await api().patch(`/api/properties/${prop._id}`).set(seller.auth).send({ price: { $gt: 0 }, $where: 'sleep(1000)' });
    assert.equal(res.status, 422);
  });

  test('query-string operators do not reach MongoDB', async () => {
    const seller = await register('seller');
    await createProperty(seller);
    const res = await api().get('/api/properties?price[$gt]=0&city[$ne]=x');
    assert.equal(res.status, 200);
  });

  test('HTML in user content is stored as plain text (escaped on output by the frontend)', async () => {
    const seller = await register('seller');
    const prop = await createProperty(seller, { title: '<img src=x onerror=alert(1)> Nice flat in Pune' });
    const res = await api().get(`/api/properties/${prop._id}`);
    assert.equal(res.headers['content-type'].includes('application/json'), true);
    assert.match(res.headers['content-security-policy'] || (await api().get('/')).headers['content-security-policy'], /script-src 'self'/);
  });

  test('security headers are present and x-powered-by is hidden', async () => {
    const res = await api().get('/');
    assert.equal(res.status, 200);
    assert.ok(res.headers['content-security-policy']);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  test('malformed JSON returns 400 with a JSON error', async () => {
    const res = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  test('unknown API routes return JSON 404', async () => {
    const res = await api().get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  test('tampered tokens are rejected', async () => {
    const buyer = await register('buyer');
    const [h, p, s] = buyer.token.split('.');
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
    payload.role = 'admin';
    const forged = [h, Buffer.from(JSON.stringify(payload)).toString('base64url'), s].join('.');
    assert.equal((await api().get('/api/admin/stats').set('Authorization', `Bearer ${forged}`)).status, 401);
  });
});

describe('Seed script', () => {
  test('seeds all five collections and the data is served by the API', async () => {
    const { seed } = require('../scripts/seed');
    const counts = await seed({ log: () => {} });
    assert.ok(counts.properties >= 20);
    assert.equal(counts.users, 11);
    assert.ok(counts.bookings > 0 && counts.favourites > 0 && counts.reports > 0);
    const res = await api().get('/api/properties').query({ limit: 48 });
    assert.ok(res.body.pagination.total >= 20);
    const login = await api().post('/api/auth/login').send({ email: 'admin@urbannest.local', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' });
    assert.equal(login.status, 200);
    assert.equal(login.body.data.user.role, 'admin');
  });
});
