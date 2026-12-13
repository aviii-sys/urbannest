/**
 * UrbanNest - Smart Property Management System
 * Entry point: validates configuration, connects to MongoDB, starts Express.
 */
const config = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

async function start() {
  try {
    config.assertValid();
    await connectDB(config.mongoUri);
    console.log('[db] Connected to MongoDB');
  } catch (err) {
    console.error(`[startup] ${err.message}`);
    console.error('Check that MongoDB is running and that .env is configured (see README.md).');
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log(`[server] UrbanNest running at http://localhost:${config.port}`);
  });

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
