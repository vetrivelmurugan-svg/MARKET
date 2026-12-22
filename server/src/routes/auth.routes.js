import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { Administrator } from '../models/Administrator.js';
import { validateBody } from '../middleware/validate.js';
import { requireAdminAuth } from '../middleware/auth.js';

const router = Router();

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password is too long.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special symbol.');

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
});

const setupAdminSchema = z.object({
  setupToken: z.string().min(6).max(200),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: strongPasswordSchema,
});

const timingSafeMatch = (a, b) => {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    if (getDatabaseStatus().status !== 'connected') {
      return res.status(503).json({
        success: false,
        message: 'Database is not connected yet.',
      });
    }
    if (!env.jwtSecret) {
      return res.status(503).json({
        success: false,
        message: 'Admin authentication is not configured yet.',
      });
    }

    const { email, password } = req.validatedBody;
    const admin = await Administrator.findOne({ email: email.toLowerCase(), isActive: true }).select(
      '+passwordHash'
    );

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const match = await bcrypt.compare(password, admin.passwordHash);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = jwt.sign(
      { sub: String(admin._id), role: admin.role },
      env.jwtSecret,
      { algorithm: 'HS256', expiresIn: env.jwtExpiresIn }
    );

    return res.json({
      success: true,
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * One-time secure first administrator creation (only works when ZERO admins exist
 * AND ADMIN_SETUP_TOKEN matches server/.env via constant-time comparison).
 */
router.post('/setup-first-admin', validateBody(setupAdminSchema), async (req, res, next) => {
  try {
    if (getDatabaseStatus().status !== 'connected') {
      return res.status(503).json({
        success: false,
        message: 'Database is not connected yet.',
      });
    }
    if (!env.adminSetupToken || !env.jwtSecret) {
      return res.status(503).json({
        success: false,
        message: 'Initial admin setup is not configured on the server.',
      });
    }

    const count = await Administrator.countDocuments();
    if (count > 0) {
      return res.status(403).json({
        success: false,
        message: 'Initial administrator already exists. Use login instead.',
      });
    }

    const { setupToken, name, email, password } = req.validatedBody;
    if (!timingSafeMatch(setupToken, env.adminSetupToken)) {
      return res.status(403).json({
        success: false,
        message: 'Invalid setup token.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await Administrator.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'admin',
    });

    return res.status(201).json({
      success: true,
      message: 'First administrator created. You can now sign in.',
      admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAdminAuth, (req, res) => {
  res.json({
    success: true,
    admin: {
      id: req.admin._id,
      name: req.admin.name,
      email: req.admin.email,
      role: req.admin.role,
      lastLoginAt: req.admin.lastLoginAt,
    },
  });
});

export default router;
