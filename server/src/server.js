import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { startPriceScheduler } from './jobs/priceScheduler.js';
import { logger } from './utils/logger.js';

const server = http.createServer(app);

// Real-time Socket.IO refreshes connected farmer dashboards whenever new verified prices arrive
const io = new SocketIOServer(server, {
  cors: {
    origin: env.clientOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

io.on('connection', (socket) => {
  logger.info(`Client connected via Socket.IO: ${socket.id}`);

  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

app.set('io', io);

const startServer = async () => {
  await connectDatabase();
  startPriceScheduler(io);

  server.listen(env.port, () => {
    logger.info(`Vivasayi Connect API running at http://localhost:${env.port}`);
    logger.info(`Health check available at http://localhost:${env.port}/api/health`);
  });
};

const shutdown = (signal) => {
  logger.info(`${signal} received. Shutting down server gracefully...`);
  server.close(() => {
    logger.info('HTTP server closed.');
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
