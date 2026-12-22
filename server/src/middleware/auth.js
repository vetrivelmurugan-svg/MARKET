import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Administrator } from '../models/Administrator.js';

export const requireAdminAuth = async (req, res, next) => {
  try {
    if (!env.jwtSecret) {
      return res.status(503).json({
        success: false,
        message: 'Admin authentication is not configured yet (set JWT_SECRET in server/.env).',
      });
    }

    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.',
      });
    }

    const token = header.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing.',
      });
    }

    // Pin HS256 to prevent JWT algorithm-confusion attacks
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    const admin = await Administrator.findById(payload.sub).lean();

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Session is invalid or account is disabled.',
      });
    }

    req.admin = admin;
    return next();
  } catch (err) {
    const isExpired = err?.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      message: isExpired
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid authentication token. Please sign in again.',
    });
  }
};

/**
 * Role-based access control middleware (backend-enforced).
 * Example: requireRole('admin') restricts sensitive operations from 'editor' accounts.
 */
export const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.admin) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }
  if (!allowedRoles.includes(req.admin.role)) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: you do not have permission to perform this action.',
    });
  }
  return next();
};
