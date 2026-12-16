import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.ts';
import {
  getDb,
  type AvatarProfileRow,
  type MeetupConnectionRow,
  type UserRow,
} from '../db.ts';
import {
  broadcastConnectionToUsers,
  broadcastProfileUpdate,
  canAccessRoom,
  DEFAULT_AVATAR_CONFIG,
  getRoomHistory,
  parseAvatarConfig,
} from '../wsMeet.ts';
import type {
  AvatarConfig,
  MeetupConnection,
  TravelerAvatarProfile,
} from '../../src/types/travel.ts';

export const socialRouter = Router();

function mapProfileRow(row: AvatarProfileRow): TravelerAvatarProfile {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    homeCity: row.home_city,
    currentDestination: row.current_destination,
    travelVibe: row.travel_vibe,
    bio: row.bio,
    avatarConfig: parseAvatarConfig(row.avatar_json),
    lookingToMeet: Boolean(row.looking_to_meet),
    updatedAt: row.updated_at,
  };
}

function getProfileOrFallback(userId: string): {
  name: string;
  avatar: AvatarConfig;
} {
  const db = getDb();
  const profile = db
    .prepare('SELECT display_name, avatar_json FROM avatar_profiles WHERE user_id = ?')
    .get(userId) as Pick<AvatarProfileRow, 'display_name' | 'avatar_json'> | undefined;
  if (profile) {
    return {
      name: profile.display_name,
      avatar: parseAvatarConfig(profile.avatar_json),
    };
  }
  const user = db
    .prepare('SELECT name FROM users WHERE user_id = ?')
    .get(userId) as Pick<UserRow, 'name'> | undefined;
  return {
    name: user?.name || 'Traveler',
    avatar: DEFAULT_AVATAR_CONFIG,
  };
}

function mapConnectionRow(row: MeetupConnectionRow): MeetupConnection {
  const from = getProfileOrFallback(row.from_user_id);
  const to = getProfileOrFallback(row.to_user_id);
  return {
    connectionId: row.connection_id,
    fromUserId: row.from_user_id,
    toUserId: row.to_user_id,
    fromName: from.name,
    toName: to.name,
    fromAvatar: from.avatar,
    toAvatar: to.avatar,
    message: row.message,
    status: row.status as MeetupConnection['status'],
    createdAt: row.created_at,
  };
}

socialRouter.get('/profiles', (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM avatar_profiles WHERE looking_to_meet = 1 OR user_id = ? ORDER BY updated_at DESC LIMIT 80'
    )
    .all(req.authUser?.user_id || '') as unknown as AvatarProfileRow[];

  const profiles = rows.map(mapProfileRow);
  const myProfile = req.authUser
    ? profiles.find((p) => p.userId === req.authUser!.user_id) || null
    : null;

  res.json({ profiles, myProfile });
});

socialRouter.put('/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.authUser!.user_id;
  const displayName =
    typeof req.body?.displayName === 'string' && req.body.displayName.trim().length >= 2
      ? req.body.displayName.trim().slice(0, 50)
      : req.authUser!.name;
  const homeCity =
    typeof req.body?.homeCity === 'string' ? req.body.homeCity.trim().slice(0, 60) : '';
  const currentDestination =
    typeof req.body?.currentDestination === 'string'
      ? req.body.currentDestination.trim().slice(0, 80)
      : '';
  const travelVibe =
    typeof req.body?.travelVibe === 'string' && req.body.travelVibe.trim().length >= 2
      ? req.body.travelVibe.trim().slice(0, 60)
      : 'City & Food Explorer';
  const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 300) : '';
  const lookingToMeet = req.body?.lookingToMeet !== false;

  if (!homeCity || !currentDestination) {
    res.status(400).json({ error: 'Please enter your home city and next destination.' });
    return;
  }
  if (bio.length < 4) {
    res.status(400).json({ error: 'Please add a short bio (at least 4 characters).' });
    return;
  }

  const avatarConfig = parseAvatarConfig(JSON.stringify(req.body?.avatarConfig || {}));
  const updatedAt = new Date().toISOString();
  const db = getDb();

  db.prepare(`
    INSERT INTO avatar_profiles (
      user_id, display_name, home_city, current_destination, travel_vibe, bio, avatar_json, looking_to_meet, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      display_name = excluded.display_name,
      home_city = excluded.home_city,
      current_destination = excluded.current_destination,
      travel_vibe = excluded.travel_vibe,
      bio = excluded.bio,
      avatar_json = excluded.avatar_json,
      looking_to_meet = excluded.looking_to_meet,
      updated_at = excluded.updated_at
  `).run(
    userId,
    displayName,
    homeCity,
    currentDestination,
    travelVibe,
    bio,
    JSON.stringify(avatarConfig),
    lookingToMeet ? 1 : 0,
    updatedAt
  );

  const saved = db
    .prepare('SELECT * FROM avatar_profiles WHERE user_id = ?')
    .get(userId) as unknown as AvatarProfileRow;
  const profile = mapProfileRow(saved);
  broadcastProfileUpdate(profile);

  res.json({ profile });
});

socialRouter.get('/connections', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.authUser!.user_id;
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM meetup_connections WHERE from_user_id = ? OR to_user_id = ? ORDER BY created_at DESC LIMIT 100'
    )
    .all(userId, userId) as unknown as MeetupConnectionRow[];

  res.json({ connections: rows.map(mapConnectionRow) });
});

socialRouter.post('/connections', requireAuth, (req: AuthedRequest, res: Response) => {
  const fromUserId = req.authUser!.user_id;
  const toUserId = typeof req.body?.toUserId === 'string' ? req.body.toUserId.trim() : '';
  const message =
    typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 240) : '';

  if (!toUserId || toUserId === fromUserId) {
    res.status(400).json({ error: 'Please select another traveler to connect with.' });
    return;
  }
  if (message.length < 2) {
    res.status(400).json({ error: 'Please add a short hello message.' });
    return;
  }

  const db = getDb();
  const targetUser = db
    .prepare('SELECT user_id FROM users WHERE user_id = ?')
    .get(toUserId) as { user_id: string } | undefined;
  if (!targetUser) {
    res.status(404).json({ error: 'Traveler account not found.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT * FROM meetup_connections
       WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)
       LIMIT 1`
    )
    .get(fromUserId, toUserId, toUserId, fromUserId) as MeetupConnectionRow | undefined;

  if (existing) {
    res.json({ connection: mapConnectionRow(existing) });
    return;
  }

  const connectionId = `conn_${crypto.randomBytes(6).toString('hex')}`;
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO meetup_connections (connection_id, from_user_id, to_user_id, message, status, created_at)
    VALUES (?, ?, ?, ?, 'PENDING', ?)
  `).run(connectionId, fromUserId, toUserId, message, createdAt);

  const inserted = db
    .prepare('SELECT * FROM meetup_connections WHERE connection_id = ?')
    .get(connectionId) as unknown as MeetupConnectionRow;
  const connection = mapConnectionRow(inserted);
  broadcastConnectionToUsers([fromUserId, toUserId], {
    type: 'connection:updated',
    connection,
  });

  res.status(201).json({ connection });
});

socialRouter.post(
  '/connections/:connectionId/respond',
  requireAuth,
  (req: AuthedRequest, res: Response) => {
    const userId = req.authUser!.user_id;
    const connectionId = req.params.connectionId;
    const nextStatus = req.body?.status === 'ACCEPTED' ? 'ACCEPTED' : 'DECLINED';

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM meetup_connections WHERE connection_id = ?')
      .get(connectionId) as MeetupConnectionRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Meetup request not found.' });
      return;
    }
    if (existing.to_user_id !== userId) {
      res.status(403).json({ error: 'Only the recipient can respond to this meetup request.' });
      return;
    }

    db.prepare('UPDATE meetup_connections SET status = ? WHERE connection_id = ?').run(
      nextStatus,
      connectionId
    );

    const updated = db
      .prepare('SELECT * FROM meetup_connections WHERE connection_id = ?')
      .get(connectionId) as unknown as MeetupConnectionRow;
    const connection = mapConnectionRow(updated);
    broadcastConnectionToUsers([existing.from_user_id, existing.to_user_id], {
      type: 'connection:updated',
      connection,
    });

    res.json({ connection });
  }
);

socialRouter.get('/messages', (req: AuthedRequest, res: Response) => {
  const roomId =
    typeof req.query.roomId === 'string' && req.query.roomId.trim()
      ? req.query.roomId.trim()
      : 'global-lounge';

  if (!canAccessRoom(roomId, req.authUser?.user_id)) {
    res.status(403).json({ error: 'Sign in required to read this private meetup room.' });
    return;
  }

  res.json({ roomId, messages: getRoomHistory(roomId) });
});
