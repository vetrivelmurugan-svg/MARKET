import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import cropsRoutes from './routes/crops.routes.js';
import marketsRoutes from './routes/markets.routes.js';
import districtsRoutes from './routes/districts.routes.js';
import pricesRoutes from './routes/prices.routes.js';
import sourcesRoutes from './routes/sources.routes.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { sanitizeRequest } from './middleware/sanitize.js';

const app = express();

// Hide Express signature header
app.disable('x-powered-by');

// Only trust reverse-proxy headers when explicitly configured in hosting environment
if (env.trustProxy) {
  app.set('trust proxy', 1);
}

// Security HTTP headers (enable HSTS strictly in production behind HTTPS)
app.use(
  helmet({
    hsts: env.nodeEnv === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Restrict CORS to explicit allowlisted frontend origins
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.clientOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS policy');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again after a few minutes.',
  },
});

// Stricter rate limit for authentication endpoints (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
  },
});

app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: false, limit: '256kb' }));
app.use(sanitizeRequest);
app.use('/api', apiLimiter);

app.get('/', (_req, res) => {
  res.json({
    name: 'Vivasayi Connect Backend',
    status: 'running',
    healthCheck: '/api/health',
  });
});

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/crops', cropsRoutes);
app.use('/api/commodities', cropsRoutes);
app.use('/api/markets', marketsRoutes);
app.use('/api/districts', districtsRoutes);
app.use('/api/prices', pricesRoutes);
app.use('/api/sources', sourcesRoutes);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/admin', adminRoutes);

// 404 and centralized error handling
app.use(notFound);
app.use(errorHandler);

export default app;
