import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export const connectDatabase = async () => {
  if (!env.mongodbUri) {
    logger.warn(
      'MONGODB_URI is not configured yet. Server will run in setup mode without a database connection (Phase 4 will wire up MongoDB collections).'
    );
    return { connected: false, reason: 'missing_uri' };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info('Connected to MongoDB successfully.');
    return { connected: true, reason: null };
  } catch (error) {
    logger.error('MongoDB connection failed:', error.message);
    return { connected: false, reason: error.message };
  }
};

export const getDatabaseStatus = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const code = mongoose.connection.readyState;
  return {
    status: env.mongodbUri ? states[code] || 'unknown' : 'not_configured',
    configured: Boolean(env.mongodbUri),
  };
};

