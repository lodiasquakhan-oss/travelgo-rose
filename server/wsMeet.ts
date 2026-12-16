import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { parseCookies, verifySessionToken } from './auth.ts';
import { CONFIG } from './config.ts';
import { getDb, type AvatarProfileRow, type MeetupMessageRow, type UserRow } from './db.ts';
import type { AvatarConfig, MeetupChatMessage, TravelerAvatarProfile } from '../src/types/travel.ts';

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinTone: '#F2C6A0',
  hairStyle: 'waves',
  hairColor: '#5B3224',
  outfitStyle: 'trench',
  outfitColor: '#DB2777',
  accessory: 'none',
  backdrop: 'blush',
  mood: 'Ready to explore',
};

export function parseAvatarConfig(raw: string | undefined | null): AvatarConfig {
  if (!raw) return DEFAULT_AVATAR_CONFIG;
  try {
    const parsed = JSON.parse(raw) as Partial<AvatarConfig>;
    return {
      skinTone: typeof parsed.skinTone === 'string' ? parsed.skinTone : DEFAULT_AVATAR_CONFIG.skinTone,
      hairStyle: parsed.hairStyle || DEFAULT_AVATAR_CONFIG.hairStyle,
      hairColor: typeof parsed.hairColor === 'string' ? parsed.hairColor : DEFAULT_AVATAR_CONFIG.hairColor,
      outfitStyle: parsed.outfitStyle || DEFAULT_AVATAR_CONFIG.outfitStyle,
      outfitColor: typeof parsed.outfitColor === 'string' ? parsed.outfitColor : DEFAULT_AVATAR_CONFIG.outfitColor,
      accessory: parsed.accessory || DEFAULT_AVATAR_CONFIG.accessory,
      backdrop: parsed.backdrop || DEFAULT_AVATAR_CONFIG.backdrop,
      mood: typeof parsed.mood === 'string' ? parsed.mood.slice(0, 40) : DEFAULT_AVATAR_CONFIG.mood,
    };
  } catch {
    return DEFAULT_AVATAR_CONFIG;
  }
}

export function canAccessRoom(roomId: string, userId?: string): boolean {
  if (roomId === 'global-lounge') return true;
  if (/^city:[a-z0-9-]{2,40}$/.test(roomId)) return true;
  if (roomId.startsWith('dm:')) {
    if (!userId) return false;
    const parts = roomId.slice(3).split(':');
    return parts.length === 2 && (parts[0] === userId || parts[1] === userId);
  }
  return false;
}

export function getRoomHistory(roomId: string, limit = 60): MeetupChatMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM meetup_messages WHERE room_id = ? ORDER BY created_at DESC LIMIT ?'
    )
    .all(roomId, limit) as unknown as MeetupMessageRow[];

  return rows
    .reverse()
    .map((r) => ({
      messageId: r.message_id,
      roomId: r.room_id,
      senderUserId: r.sender_user_id,
      senderName: r.sender_name,
      senderAvatar: parseAvatarConfig(r.sender_avatar_json),
      text: r.text,
      createdAt: r.created_at,
    }));
}

interface MeetClient {
  ws: WebSocket;
  userId?: string;
  userName?: string;
  roomId: string;
}

const clients = new Set<MeetClient>();

function getOnlineUserIds(): string[] {
  const ids = new Set<string>();
  for (const c of clients) {
    if (c.userId && c.ws.readyState === WebSocket.OPEN) {
      ids.add(c.userId);
    }
  }
  return Array.from(ids);
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastAll(payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(encoded);
    }
  }
}

function broadcastPresence(): void {
  const onlineUserIds = getOnlineUserIds();
  broadcastAll({
    type: 'presence:update',
    onlineUserIds,
    activeCount: clients.size,
  });
}

export function broadcastProfileUpdate(profile: TravelerAvatarProfile): void {
  broadcastAll({ type: 'profile:updated', profile });
}

export function broadcastConnectionToUsers(userIds: string[], payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const c of clients) {
    if (c.userId && userIds.includes(c.userId) && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(encoded);
    }
  }
}

export function attachMeetWebSocket(server: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', 'http://127.0.0.1');
    if (reqUrl.pathname !== '/ws/meet') {
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      const cookies = parseCookies(request.headers.cookie);
      const tokenParam = reqUrl.searchParams.get('token') || '';
      const token = tokenParam || cookies[CONFIG.sessionCookieName] || '';

      let userId: string | undefined;
      let userName: string | undefined;

      if (token) {
        const session = verifySessionToken(token);
        if (session) {
          const db = getDb();
          const row = db
            .prepare('SELECT user_id, name FROM users WHERE user_id = ?')
            .get(session.userId) as Pick<UserRow, 'user_id' | 'name'> | undefined;
          if (row) {
            userId = row.user_id;
            userName = row.name;
          }
        }
      }

      const requestedRoom = reqUrl.searchParams.get('roomId') || 'global-lounge';
      const initialRoom = canAccessRoom(requestedRoom, userId)
        ? requestedRoom
        : 'global-lounge';

      const client: MeetClient = {
        ws,
        userId,
        userName,
        roomId: initialRoom,
      };
      clients.add(client);

      sendJson(ws, {
        type: 'init',
        roomId: initialRoom,
        onlineUserIds: getOnlineUserIds(),
        activeCount: clients.size,
        messages: getRoomHistory(initialRoom),
      });
      broadcastPresence();

      ws.on('message', (rawData) => {
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(rawData.toString()) as Record<string, unknown>;
        } catch {
          return;
        }

        if (parsed.type === 'auth' && typeof parsed.token === 'string') {
          const session = verifySessionToken(parsed.token);
          if (session) {
            const db = getDb();
            const row = db
              .prepare('SELECT user_id, name FROM users WHERE user_id = ?')
              .get(session.userId) as Pick<UserRow, 'user_id' | 'name'> | undefined;
            if (row) {
              client.userId = row.user_id;
              client.userName = row.name;
              broadcastPresence();
            }
          }
          return;
        }

        if (parsed.type === 'room:join' && typeof parsed.roomId === 'string') {
          const targetRoom = parsed.roomId.trim();
          if (!canAccessRoom(targetRoom, client.userId)) {
            sendJson(ws, { type: 'error', error: 'Sign in required to enter this private room.' });
            return;
          }
          client.roomId = targetRoom;
          sendJson(ws, {
            type: 'room:history',
            roomId: targetRoom,
            messages: getRoomHistory(targetRoom),
          });
          return;
        }

        if (parsed.type === 'chat:send') {
          if (!client.userId) {
            sendJson(ws, {
              type: 'error',
              error: 'Please sign in to send messages to other travelers.',
            });
            return;
          }
          const targetRoom =
            typeof parsed.roomId === 'string' ? parsed.roomId.trim() : client.roomId;
          if (!canAccessRoom(targetRoom, client.userId)) {
            sendJson(ws, { type: 'error', error: 'Not authorized for this chat room.' });
            return;
          }
          const text = typeof parsed.text === 'string' ? parsed.text.trim().slice(0, 600) : '';
          if (!text) return;

          const db = getDb();
          const profile = db
            .prepare('SELECT display_name, avatar_json FROM avatar_profiles WHERE user_id = ?')
            .get(client.userId) as Pick<AvatarProfileRow, 'display_name' | 'avatar_json'> | undefined;

          const senderName = profile?.display_name || client.userName || 'Traveler';
          const senderAvatar = parseAvatarConfig(profile?.avatar_json);
          const messageId = `msg_${crypto.randomBytes(6).toString('hex')}`;
          const createdAt = new Date().toISOString();

          db.prepare(`
            INSERT INTO meetup_messages (
              message_id, room_id, sender_user_id, sender_name, sender_avatar_json, text, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(
            messageId,
            targetRoom,
            client.userId,
            senderName,
            JSON.stringify(senderAvatar),
            text,
            createdAt
          );

          const chatMsg: MeetupChatMessage = {
            messageId,
            roomId: targetRoom,
            senderUserId: client.userId,
            senderName,
            senderAvatar,
            text,
            createdAt,
          };

          const encoded = JSON.stringify({ type: 'chat:message', message: chatMsg });
          for (const peer of clients) {
            if (peer.roomId === targetRoom && peer.ws.readyState === WebSocket.OPEN) {
              peer.ws.send(encoded);
            }
          }
        }
      });

      ws.on('close', () => {
        clients.delete(client);
        broadcastPresence();
      });
    });
  });
}
