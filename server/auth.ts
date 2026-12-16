import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { UserPublic } from '../src/types/travel.ts';
import { CONFIG } from './config.ts';
import { getDb, type UserRow } from './db.ts';

export interface SessionPayload {
  userId: string;
  email: string;
  exp: number;
}

export interface AuthedRequest extends Request {
  authUser?: UserRow;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', CONFIG.sessionSecret)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = decodeURIComponent(pair.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(CONFIG.sessionTtlMs / 1000);
  res.setHeader(
    'Set-Cookie',
    `${CONFIG.sessionCookieName}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${CONFIG.sessionCookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function verifyAdminPasscode(candidate: string): boolean {
  if (!CONFIG.adminPasscode || !candidate) return false;
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(CONFIG.adminPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

export function toPublicUser(row: UserRow): UserPublic {
  return {
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role: row.role === 'admin' ? 'admin' : 'traveler',
    snsSubscribed: Boolean(row.sns_subscribed),
    createdAt: row.created_at,
  };
}

export function attachAuthUser(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[CONFIG.sessionCookieName];
  }

  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const db = getDb();
      const user = db
        .prepare('SELECT * FROM users WHERE user_id = ?')
        .get(payload.userId) as UserRow | undefined;
      if (user) {
        req.authUser = user;
      }
    }
  }
  next();
}

export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in first.' });
    return;
  }

  // Verify CSRF mitigation header on mutating cookie-based requests
  const hasBearer = Boolean(
    req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
  );
  if (
    !hasBearer &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    const customHeader = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    const originMatchesHost = Boolean(
      origin && host && origin.replace(/^https?:\/\//, '') === host
    );
    if (customHeader !== 'TravelGoRose' && !originMatchesHost) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  next();
}

export function requireAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in first.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}
