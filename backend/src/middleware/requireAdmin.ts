import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AppRepository } from '../repositories/types.js';

export const ADMIN_SESSION_COOKIE = 'nj_admin_session';

export interface AdminTokenClaims {
  sub: string;
  jti: string;
  email: string;
}

export interface AuthenticatedAdminRequest extends Request {
  admin?: {
    id: string;
    email: string;
    name: string;
    sessionId: string;
  };
}

export function getJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET (at least 16 chars) must be set in production.');
  }
  return 'dev-only-naveen-jewellers-secret-change-in-prod';
}

export function createAdminMiddleware(repo: AppRepository) {
  return async function requireAdmin(
    req: AuthenticatedAdminRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const cookieToken = req.cookies?.[ADMIN_SESSION_COOKIE] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : undefined;

    const token = cookieToken || bearerToken;
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const decoded = jwt.verify(token, getJwtSecret()) as AdminTokenClaims;
      if (!decoded.sub || !decoded.jti) {
        res.status(401).json({ error: 'Invalid session token.' });
        return;
      }

      const activeSession = await repo.findActiveSession(decoded.jti);
      if (!activeSession || activeSession.userId !== decoded.sub) {
        res.status(401).json({ error: 'Session expired or revoked.' });
        return;
      }

      const admin = await repo.findAdminById(decoded.sub);
      if (!admin || !admin.isActive) {
        res.status(401).json({ error: 'Admin account unavailable.' });
        return;
      }

      req.admin = {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        sessionId: activeSession.id,
      };
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
  };
}
