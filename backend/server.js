import 'dotenv/config';
import { createAdapter } from '@socket.io/redis-adapter';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import {
  connectDatabase,
  createRedisClients,
  disconnectDatabase,
  getDatabaseHealth,
} from './config/db.js';
import { initFirebaseAdmin } from './config/firebase.js';
import alertRoutes from './routes/alerts.js';
import authRoutes from './routes/auth.js';
import deviceRoutes from './routes/devices.js';
import fleetRoutes from './routes/fleet.js';
import geofenceRoutes from './routes/geofences.js';
import policyRoutes from './routes/policies.js';
import { attachSocketHandlers } from './sockets/index.js';

const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:3000'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS policy`));
    }
  },
  credentials: true,
};

async function startServer() {
  initFirebaseAdmin();
  await connectDatabase();
  console.log('MongoDB connected for GuardianShield fleet.');

  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '4mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/fleet', apiLimiter, fleetRoutes);
  app.use('/api/devices', apiLimiter, deviceRoutes);
  app.use('/api/geofences', apiLimiter, geofenceRoutes);
  app.use('/api/alerts', apiLimiter, alertRoutes);
  app.use('/api/policies', apiLimiter, policyRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      db: getDatabaseHealth(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: corsOptions,
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 1e6,
  });

  const redisClients = await createRedisClients();
  if (redisClients) {
    io.adapter(createAdapter(redisClients.pubClient, redisClients.subClient));
    console.log('Socket.io Redis Adapter enabled.');
  }

  app.set('io', io);
  attachSocketHandlers(io);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GuardianShield backend listening on port ${PORT}`);
  });

  async function shutdown() {
    io.close();
    if (redisClients) {
      await redisClients.pubClient.quit();
      await redisClients.subClient.quit();
    }
    await disconnectDatabase();
    httpServer.close(() => process.exit(0));
  }

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal GuardianShield startup failure:', err);
  process.exit(1);
});
