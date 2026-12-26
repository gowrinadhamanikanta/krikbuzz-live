import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { signToken } from '../../middleware/auth.js';
import { publicUser } from '../../db/store.js';
import { env } from '../../config/env.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Please enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email'),
});

const resetSchema = z.object({
  email: z.string().trim().email('Please enter a valid email'),
  code: z.string().trim().length(6, 'Reset code must be 6 digits'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const RESET_TTL_MS = 15 * 60 * 1000;

export function createAuthRouter(store, { requireAuth }) {
  const router = Router();
  const resetCodes = new Map();

  router.post('/register', async (req, res, next) => {
    try {
      const parsed = registerSchema.parse(req.body);
      const existing = await store.findUserByEmail(parsed.email);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const passwordHash = await bcrypt.hash(parsed.password, 10);
      // Security: public registration ALWAYS assigns the `fan` role.
      const user = await store.createUser({
        name: parsed.name,
        email: parsed.email,
        passwordHash,
        role: 'fan',
      });
      const token = signToken(user);
      return res.status(201).json({ token, user: publicUser(user) });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.parse(req.body);
      const user = await store.findUserByEmail(parsed.email);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const ok = await bcrypt.compare(parsed.password, user.passwordHash);
      if (!ok) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const token = signToken(user);
      return res.json({ token, user: publicUser(user) });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const fresh = await store.findUserById(req.user.id);
      if (!fresh) return res.status(404).json({ error: 'User not found' });
      return res.json({ user: publicUser(fresh) });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/forgot-password', async (req, res, next) => {
    try {
      const parsed = forgotSchema.parse(req.body);
      const email = parsed.email.toLowerCase();
      const user = await store.findUserByEmail(email);

      if (!user) {
        return res.json({
          message: 'If an account exists for that email, a 6-digit reset code has been generated.',
        });
      }

      const code = String(crypto.randomInt(100000, 999999));
      resetCodes.set(email, { code, expiresAt: Date.now() + RESET_TTL_MS });

      const payload = {
        message: 'A 6-digit password reset code has been generated (valid for 15 minutes).',
      };
      if (env.nodeEnv !== 'production') {
        payload.devResetCode = code;
      }
      return res.json(payload);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/reset-password', async (req, res, next) => {
    try {
      const parsed = resetSchema.parse(req.body);
      const email = parsed.email.toLowerCase();
      const entry = resetCodes.get(email);

      if (!entry || Date.now() > entry.expiresAt || entry.code !== parsed.code) {
        return res.status(400).json({ error: 'Invalid or expired reset code.' });
      }

      const passwordHash = await bcrypt.hash(parsed.newPassword, 10);
      const updated = await store.updateUserPassword(email, passwordHash);
      if (!updated) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      resetCodes.delete(email);
      return res.json({ message: 'Password updated successfully. You can now log in.' });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
