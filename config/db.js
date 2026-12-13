const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

/** Connect to MongoDB. Throws if the server is unreachable. */
async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
