/**
 * Creates (or promotes) an administrator account without touching other data.
 * Administrators can never be created through public registration.
 *
 *   ADMIN_NAME="Jane Admin" ADMIN_EMAIL=jane@example.com ADMIN_PASSWORD='Str0ngPass!' npm run create-admin
 */
const config = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const { v } = require('../utils/validation');

async function main() {
  try {
    const data = v({ name: process.env.ADMIN_NAME || 'Administrator', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
      .string('name', { required: true, min: 2, max: 60 })
      .email('email')
      .password('password')
      .result();

    await connectDB(config.mongoUri);
    let user = await User.findOne({ email: data.email }).select('+password');
    if (user) {
      user.role = 'admin';
      user.status = 'active';
      user.password = data.password;
      await user.save();
      console.log(`[admin] Existing user ${data.email} is now an administrator (password updated).`);
    } else {
      user = await User.create({ ...data, role: 'admin' });
      console.log(`[admin] Administrator ${data.email} created.`);
    }
  } catch (err) {
    const details = err.errors && Array.isArray(err.errors) ? ` ${err.errors.map((e) => `${e.field}: ${e.message}`).join('; ')}` : '';
    console.error(`[admin] Failed: ${err.message}${details}`);
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables (see README.md).');
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

main();
