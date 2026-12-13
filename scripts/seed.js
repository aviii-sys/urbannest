/**
 * Seeds MongoDB with demo data for local development.
 *
 *   npm run seed
 *
 * WARNING: this deletes all existing UrbanNest users, properties, bookings,
 * favourites and reports in the configured database first.
 */
const mongoose = require('mongoose');
const config = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { User, Property, Booking, Favourite, FraudReport } = require('../models');
const data = require('./seedData');
const { todayIST, addDays, parseDay } = require('../utils/dates');

const PASSWORDS = {
  admin: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  seller: process.env.SEED_SELLER_PASSWORD || 'Seller@123',
  buyer: process.env.SEED_BUYER_PASSWORD || 'Buyer@123'
};
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'admin@urbannest.local').toLowerCase();

const daysAgo = (n, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

/** Backdate createdAt/updatedAt without triggering Mongoose timestamps. */
const backdate = (Model, id, date) => Model.collection.updateOne({ _id: id }, { $set: { createdAt: date, updatedAt: date } });

async function seed({ log = console.log } = {}) {
  await Promise.all([User, Property, Booking, Favourite, FraudReport].map((M) => M.deleteMany({})));
  await Promise.all([User, Property, Booking, Favourite, FraudReport].map((M) => M.syncIndexes()));

  // Users (created one by one so the bcrypt pre-save hook runs).
  const admin = await User.create({ name: 'Platform Administrator', email: ADMIN_EMAIL, password: PASSWORDS.admin, phone: '9000000001', role: 'admin' });
  await backdate(User, admin._id, daysAgo(60));

  const users = {};
  let offset = 55;
  for (const s of data.sellers) {
    const { key, ...fields } = s;
    users[key] = await User.create({ ...fields, password: PASSWORDS.seller, role: 'seller' });
    await backdate(User, users[key]._id, daysAgo(offset--));
  }
  offset = 30;
  for (const b of data.buyers) {
    const { key, ...fields } = b;
    users[key] = await User.create({ ...fields, password: PASSWORDS.buyer, role: 'buyer' });
    await backdate(User, users[key]._id, daysAgo((offset -= 3)));
  }

  // Properties
  const props = {};
  for (const p of data.properties) {
    const { key, seller, daysAgo: age, ...fields } = p;
    props[key] = await Property.create({ ...fields, seller: users[seller]._id });
    await backdate(Property, props[key]._id, daysAgo(age, 9 + (age % 8)));
  }

  // Bookings
  const today = todayIST();
  for (const b of data.bookings) {
    const property = props[b.property];
    const booking = await Booking.create({
      buyer: users[b.buyer]._id,
      property: property._id,
      seller: property.seller,
      visitDate: parseDay(addDays(today, b.visitIn)),
      visitTime: b.time,
      message: b.message,
      status: b.status,
      sellerNote: b.sellerNote || ''
    });
    await backdate(Booking, booking._id, daysAgo(Math.max(1, -b.visitIn + 2), 12));
  }

  // Favourites
  for (const [buyer, property] of data.favourites) {
    await Favourite.create({ buyer: users[buyer]._id, property: props[property]._id });
  }

  // Fraud reports
  for (const r of data.reports) {
    const report = await FraudReport.create({
      reporter: users[r.reporter]._id,
      property: props[r.property]._id,
      reason: r.reason,
      description: r.description,
      status: r.status || 'pending',
      adminNotes: r.adminNotes || '',
      ...(r.status && r.status !== 'pending' ? { reviewedBy: admin._id, reviewedAt: daysAgo(1) } : {})
    });
    await backdate(FraudReport, report._id, daysAgo(r.status ? 5 : 1, 15));
  }

  const counts = {
    users: await User.countDocuments(),
    properties: await Property.countDocuments(),
    bookings: await Booking.countDocuments(),
    favourites: await Favourite.countDocuments(),
    reports: await FraudReport.countDocuments()
  };
  log(`[seed] Inserted ${JSON.stringify(counts)}`);
  return counts;
}

async function main() {
  if (config.isProduction && !process.argv.includes('--force')) {
    console.error('[seed] Refusing to wipe a production database. Pass --force if you really mean it.');
    process.exit(1);
  }
  try {
    await connectDB(config.mongoUri);
    console.log(`[seed] Connected to ${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`);
    await seed();
    console.log('\nDemo accounts (local development only):');
    console.log(`  Admin   ${ADMIN_EMAIL} / ${PASSWORDS.admin}`);
    console.log(`  Seller  rohan.mehta@example.com / ${PASSWORDS.seller}   (also ananya.iyer, vikram.rawat, priya.kulkarni, karan.malhotra)`);
    console.log(`  Buyer   aarav.sharma@example.com / ${PASSWORDS.buyer}   (also neha.gupta, arjun.nair, ishita.bose; rahul.verma is suspended)`);
  } catch (err) {
    console.error('[seed] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) main();

module.exports = { seed, PASSWORDS, ADMIN_EMAIL };
