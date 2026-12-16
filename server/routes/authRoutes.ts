import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import {
  clearSessionCookie,
  hashPassword,
  setSessionCookie,
  signSessionToken,
  toPublicUser,
  verifyAdminPasscode,
  verifyPassword,
  type AuthedRequest,
} from '../auth.ts';
import { CONFIG } from '../config.ts';
import { getDb, type UserRow } from '../db.ts';
import { publishSnsAlert } from '../services/snsService.ts';

export const authRouter = Router();

authRouter.get('/me', (req: AuthedRequest, res: Response) => {
  if (!req.authUser) {
    res.json({ user: null });
    return;
  }
  res.json({ user: toPublicUser(req.authUser) });
});

authRouter.get('/admin-status', (_req: AuthedRequest, res: Response) => {
  const db = getDb();
  const row = db
    .prepare("SELECT user_id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { user_id: string } | undefined;

  res.json({
    adminEmail: CONFIG.adminEmail,
    adminClaimed: Boolean(row),
    hasEnvPasscode: Boolean(CONFIG.adminPasscode),
  });
});

authRouter.post('/claim-admin', (req: AuthedRequest, res: Response) => {
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name =
    typeof req.body?.name === 'string' && req.body.name.trim().length >= 2
      ? req.body.name.trim()
      : 'TravelGo Admin';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

  if (email !== CONFIG.adminEmail) {
    res.status(403).json({
      error: `Only the designated administrator email (${CONFIG.adminEmail}) can claim admin access.`,
    });
    return;
  }

  const db = getDb();
  const existingAdmin = db
    .prepare("SELECT user_id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { user_id: string } | undefined;

  // If ADMIN_PASSCODE is configured on the server, it overrides and verifies admin sign-in/elevation
  if (CONFIG.adminPasscode) {
    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid server admin passcode.' });
      return;
    }

    const existingUser = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as UserRow | undefined;

    let adminRow: UserRow;
    if (existingUser) {
      db.prepare("UPDATE users SET role = 'admin' WHERE user_id = ?").run(
        existingUser.user_id
      );
      adminRow = db
        .prepare('SELECT * FROM users WHERE user_id = ?')
        .get(existingUser.user_id) as unknown as UserRow;
    } else {
      const effectivePassword = password.length >= 6 ? password : passcode;
      const now = new Date().toISOString();
      const userId = `usr_admin_${crypto.randomBytes(5).toString('hex')}`;
      db.prepare(`
        INSERT INTO users (user_id, pk, sk, name, email, password_hash, role, sns_subscribed, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'admin', 1, ?)
      `).run(userId, `USER#${email}`, 'PROFILE', name, email, hashPassword(effectivePassword), now);
      adminRow = db
        .prepare('SELECT * FROM users WHERE user_id = ?')
        .get(userId) as unknown as UserRow;
    }

    const token = signSessionToken({
      userId: adminRow.user_id,
      email: adminRow.email,
      exp: Date.now() + CONFIG.sessionTtlMs,
    });
    setSessionCookie(res, token);
    res.json({ user: toPublicUser(adminRow), token });
    return;
  }

  // First-run atomic admin claim (locks permanently once claimed unless ADMIN_PASSCODE is set)
  if (existingAdmin) {
    res.status(403).json({
      error: 'Administrator access has already been claimed. Please sign in with your admin password.',
    });
    return;
  }

  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Choose an admin password (6–128 characters).' });
    return;
  }

  const now = new Date().toISOString();
  const existingEmailUser = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as UserRow | undefined;

  let claimedUser: UserRow;
  if (existingEmailUser) {
    db.prepare(
      "UPDATE users SET role = 'admin', password_hash = ?, name = ? WHERE user_id = ?"
    ).run(hashPassword(password), name, existingEmailUser.user_id);
    claimedUser = db
      .prepare('SELECT * FROM users WHERE user_id = ?')
      .get(existingEmailUser.user_id) as unknown as UserRow;
  } else {
    const userId = `usr_admin_${crypto.randomBytes(5).toString('hex')}`;
    db.prepare(`
      INSERT INTO users (user_id, pk, sk, name, email, password_hash, role, sns_subscribed, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'admin', 1, ?)
    `).run(userId, `USER#${email}`, 'PROFILE', name, email, hashPassword(password), now);
    claimedUser = db
      .prepare('SELECT * FROM users WHERE user_id = ?')
      .get(userId) as unknown as UserRow;
  }

  const token = signSessionToken({
    userId: claimedUser.user_id,
    email: claimedUser.email,
    exp: Date.now() + CONFIG.sessionTtlMs,
  });
  setSessionCookie(res, token);
  res.status(201).json({ user: toPublicUser(claimedUser), token });
});

authRouter.post('/register', (req: AuthedRequest, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT user_id FROM users WHERE email = ?')
    .get(email) as { user_id: string } | undefined;

  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;
  const pk = `USER#${email}`;
  const passwordHash = hashPassword(password);

  db.prepare(`
    INSERT INTO users (user_id, pk, sk, name, email, password_hash, sns_subscribed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(userId, pk, 'PROFILE', name, email, passwordHash, 1, now);

  const created = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(userId) as unknown as UserRow;

  publishSnsAlert(
    created,
    'SUBSCRIPTION_CONFIRMED',
    'TravelGo Rose — SNS Email Subscription Confirmed',
    `Your email subscription to topic ${CONFIG.snsTopicArn} is active. Booking confirmations and cancellations will appear here.`
  );

  const token = signSessionToken({
    userId: created.user_id,
    email: created.email,
    exp: Date.now() + CONFIG.sessionTtlMs,
  });

  setSessionCookie(res, token);
  res.status(201).json({ user: toPublicUser(created), token });
});

authRouter.post('/login', (req: AuthedRequest, res: Response) => {
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const user = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as UserRow | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signSessionToken({
    userId: user.user_id,
    email: user.email,
    exp: Date.now() + CONFIG.sessionTtlMs,
  });

  setSessionCookie(res, token);
  res.json({ user: toPublicUser(user), token });
});

authRouter.post('/logout', (_req: AuthedRequest, res: Response) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});
