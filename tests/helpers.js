/**
 * Test helpers: start a throwaway MongoDB server (mongodb-memory-server
 * downloads and runs a real mongod binary), connect Mongoose, and expose
 * the Express app through supertest.
 */
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.BCRYPT_ROUNDS = '4'; // fast hashing in tests only
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'urbannest-uploads-'));

const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const app = require('../app');
const User = require('../models/User');

let mongod;

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri('urbannest_test'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

async function stopDb() {
  await disconnectDB();
  if (mongod) await mongod.stop();
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
}

async function clearDb() {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
}

const api = () => request(app);

let counter = 0;
/** Register a buyer or seller through the API and return { token, user, auth }. */
async function register(role = 'buyer', overrides = {}) {
  counter += 1;
  const body = {
    name: `Test ${role} ${counter}`,
    email: `${role}${counter}@example.com`,
    password: 'Passw0rd!',
    phone: `98765${String(10000 + counter).slice(-5)}`,
    role,
    ...overrides
  };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  const { token, user } = res.body.data;
  return { token, user, password: body.password, auth: { Authorization: `Bearer ${token}` } };
}

/** Admins cannot register publicly, so tests create them directly in the database. */
async function createAdmin() {
  counter += 1;
  const email = `admin${counter}@example.com`;
  await User.create({ name: 'Test Admin', email, password: 'Adm1nPass!', role: 'admin' });
  const res = await api().post('/api/auth/login').send({ email, password: 'Adm1nPass!' });
  return { token: res.body.data.token, user: res.body.data.user, auth: { Authorization: `Bearer ${res.body.data.token}` } };
}

const validProperty = (overrides = {}) => ({
  title: '3 BHK Apartment in Test Locality',
  description: 'A bright and spacious apartment used in automated tests, close to schools and the metro.',
  propertyType: 'apartment',
  listingType: 'sale',
  price: 12500000,
  address: 'Sector 21, Test Road',
  city: 'Pune',
  state: 'Maharashtra',
  latitude: 18.52,
  longitude: 73.85,
  area: 1450,
  bedrooms: 3,
  bathrooms: 2,
  amenities: ['Parking', 'Lift'],
  ...overrides
});

async function createProperty(seller, overrides = {}) {
  const res = await api().post('/api/properties').set(seller.auth).send(validProperty(overrides));
  if (res.status !== 201) throw new Error(`createProperty failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

/** A valid 1x1 PNG. */
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** YYYY-MM-DD n days from today (India time, matching the server). */
function dayFromToday(n) {
  const { todayIST, addDays } = require('../utils/dates');
  return addDays(todayIST(), n);
}

module.exports = { startDb, stopDb, clearDb, api, register, createAdmin, validProperty, createProperty, PNG_1X1, dayFromToday };
