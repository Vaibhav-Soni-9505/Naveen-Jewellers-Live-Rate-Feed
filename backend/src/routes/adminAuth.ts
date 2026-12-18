import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import {
  ADMIN_SESSION_COOKIE,
  createAdminMiddleware,
  getJwtSecret,
  type AuthenticatedAdminRequest,
} from '../middleware/requireAdmin.js';
import type { AppRepository } from '../repositories/types.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(200),
});

const SESSION_TTL_HOURS = 12;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;

export function createAdminAuthRouter(repo: AppRepository): Router {
  const router = Router();
  const requireAdmin = createAdminMiddleware(repo);
  const failedAttempts = new Map<string, { count: number; resetAt: number }>();

  const recordFailure = (key: string) => {
    const now = Date.now();
    const cur = failedAttempts.get(key);
    if (!cur || now > cur.resetAt) {
      failedAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
      return;
    }
    cur.count += 1;
  };

  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const attemptKey = `${req.ip ?? 'unknown'}:${parsed.data.email.toLowerCase().trim()}`;
    const existing = failedAttempts.get(attemptKey);
    if (existing && Date.now() <= existing.resetAt && existing.count >= MAX_FAILED_ATTEMPTS) {
      res.status(429).json({
        error: 'Too many failed sign-in attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    const admin = await repo.findAdminByEmail(parsed.data.email);
    if (!admin || !admin.isActive) {
      recordFailure(attemptKey);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const passwordMatches = await bcrypt.compare(parsed.data.password, admin.passwordHash);
    if (!passwordMatches) {
      recordFailure(attemptKey);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    failedAttempts.delete(attemptKey);

    const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
    const session = await repo.createSession({
      userId: admin.id,
      expiresAt,
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    });

    const token = jwt.sign(
      { sub: admin.id, jti: session.id, email: admin.email },
      getJwtSecret(),
      { expiresIn: `${SESSION_TTL_HOURS}h` }
    );

    res.cookie(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: expiresAt,
      path: '/',
    });

    res.json({
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      },
      expiresAt: expiresAt.toISOString(),
    });
  });

  router.post('/logout', requireAdmin, async (req: AuthenticatedAdminRequest, res) => {
    if (req.admin?.sessionId) {
      await repo.revokeSession(req.admin.sessionId);
    }
    res.clearCookie(ADMIN_SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  router.get('/me', requireAdmin, (req: AuthenticatedAdminRequest, res) => {
    res.json({
      admin: {
        id: req.admin!.id,
        email: req.admin!.email,
        name: req.admin!.name,
      },
      storageKind: repo.kind,
    });
  });

  return router;
}
