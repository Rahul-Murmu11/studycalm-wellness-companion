const mongoose = require('mongoose');

// Disable command buffering so serverless requests fail fast with 503
// instead of hanging for 10,000ms when MongoDB is unreachable.
mongoose.set('bufferCommands', false);

let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * Serverless-safe cached Mongoose connection.
 * Reuses active connections across warm Vercel invocations.
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri || typeof mongoUri !== 'string' || mongoUri.trim() === '') {
    throw new Error('MONGO_URI environment variable is not configured.');
  }

  // Return existing active connection if healthy
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  // Reset stale cached connection reference
  if (cached.conn && mongoose.connection.readyState !== 1) {
    cached.conn = null;
  }

  if (!cached.promise) {
    const options = {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
      bufferCommands: false,
    };

    cached.promise = mongoose
      .connect(mongoUri, options)
      .then((mongooseInstance) => mongooseInstance)
      .catch((error) => {
        // Clear failed promise so subsequent requests can retry
        cached.promise = null;
        throw error;
      });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    cached.conn = null;
    throw error;
  }
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

module.exports = { connectDB, getDBStatus };
