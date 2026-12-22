import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
  // Never log secrets, passwords, or raw Authorization headers
  logger.error(`Error on ${req.method} ${req.originalUrl}: ${err.message}`);

  let statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  let message = err.message || 'Internal server error';

  // Map common database / parser errors to safe client-facing status codes
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid record identifier format.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Input validation failed.';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with the same unique key already exists.';
  } else if (statusCode === 500 && env.nodeEnv === 'production') {
    message = 'An unexpected server error occurred.';
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};
