import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { publicUser } from '../db/store.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, name: user.name },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function createAuthMiddleware(store) {
  async function attachUser(req, _res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      req.user = null;
      return next();
    }
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      const user = await store.findUserById(payload.sub);
      req.user = user ? publicUser(user) : null;
    } catch {
      req.user = null;
    }
    return next();
  }

  function requireAuth(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    return next();
  }

  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required. Please log in.' });
      }
      if (!roles.includes(req.user.role)) {
        return res.status(403).json({
          error: `Forbidden. Requires role: ${roles.join(' or ')}.`,
        });
      }
      return next();
    };
  }

  return { attachUser, requireAuth, requireRole };
}
