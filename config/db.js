const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

let connectPromise = null;

/** Connect to MongoDB, reusing active or in-flight connections across serverless invocations. */
async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectPromise) {
    connectPromise = mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 }).catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  await connectPromise;
  return mongoose.connection;
}

async function disconnectDB() {
  connectPromise = null;
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
