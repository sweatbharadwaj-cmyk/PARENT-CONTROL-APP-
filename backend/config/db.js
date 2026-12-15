import Redis from 'ioredis';
import mongoose from 'mongoose';

const DEFAULT_MONGODB_URI = 'mongodb://127.0.0.1:27017/guardianshield';

export async function connectDatabase(uri = process.env.MONGODB_URI || DEFAULT_MONGODB_URI) {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });

  await mongoose.connect(uri, {
    maxPoolSize: 50,
    minPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseHealth() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return {
    readyState: mongoose.connection.readyState,
    stateLabel: states[mongoose.connection.readyState] || 'unknown',
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
  };
}

export async function createRedisClients(redisUrl = process.env.REDIS_URL || '') {
  if (!redisUrl) {
    return null;
  }

  const pubClient = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
  const subClient = pubClient.duplicate();

  await Promise.all([
    new Promise((resolve, reject) => {
      pubClient.once('ready', resolve);
      pubClient.once('error', reject);
    }),
    new Promise((resolve, reject) => {
      subClient.once('ready', resolve);
      subClient.once('error', reject);
    }),
  ]);

  return { pubClient, subClient };
}
