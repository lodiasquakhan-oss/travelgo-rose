import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.ts';
import { getDb, type TravelMateRow } from '../db.ts';
import type { TravelMatePost } from '../../src/types/travel.ts';

export const travelMateRouter = Router();

function mapRow(row: TravelMateRow): TravelMatePost {
  return {
    mateId: row.mate_id,
    userId: row.user_id,
    hostName: row.host_name,
    destination: row.destination,
    country: row.country || '',
    lat: row.lat,
    lng: row.lng,
    startDate: row.start_date,
    endDate: row.end_date,
    travelStyle: row.travel_style,
    spotsOpen: row.spots_open,
    bio: row.bio,
    contactNote: row.contact_note,
    createdAt: row.created_at,
  };
}

travelMateRouter.get('/', (req, res: Response) => {
  const destinationFilter =
    typeof req.query.destination === 'string'
      ? req.query.destination.trim().toLowerCase()
      : '';
  const latParam = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
  const lngParam = req.query.lng !== undefined ? Number(req.query.lng) : undefined;

  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM travel_mates ORDER BY created_at DESC LIMIT 100')
    .all() as unknown as TravelMateRow[];

  let posts = rows.map(mapRow);

  if (destinationFilter) {
    const matched = posts.filter(
      (p) =>
        p.destination.toLowerCase().includes(destinationFilter) ||
        p.country.toLowerCase().includes(destinationFilter)
    );
    if (matched.length > 0) {
      posts = matched;
    }
  } else if (
    typeof latParam === 'number' &&
    Number.isFinite(latParam) &&
    typeof lngParam === 'number' &&
    Number.isFinite(lngParam)
  ) {
    posts = [...posts].sort((a, b) => {
      const distA = Math.hypot(a.lat - latParam, a.lng - lngParam);
      const distB = Math.hypot(b.lat - latParam, b.lng - lngParam);
      return distA - distB;
    });
  }

  res.json({ travelMates: posts });
});

travelMateRouter.post('/', requireAuth, (req: AuthedRequest, res: Response) => {
  const destination =
    typeof req.body?.destination === 'string' ? req.body.destination.trim() : '';
  const country =
    typeof req.body?.country === 'string' ? req.body.country.trim().slice(0, 80) : '';
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  const startDate =
    typeof req.body?.startDate === 'string' ? req.body.startDate.trim() : '';
  const endDate =
    typeof req.body?.endDate === 'string' ? req.body.endDate.trim() : '';
  const travelStyle =
    typeof req.body?.travelStyle === 'string' ? req.body.travelStyle.trim() : '';
  const spotsOpen = Math.min(6, Math.max(1, Math.round(Number(req.body?.spotsOpen || 1))));
  const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim() : '';
  const contactNote =
    typeof req.body?.contactNote === 'string' ? req.body.contactNote.trim() : '';

  if (destination.length < 2 || destination.length > 100) {
    res.status(400).json({ error: 'Please provide a destination name (2–100 characters).' });
    return;
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid destination coordinates are required.' });
    return;
  }
  if (!startDate || !endDate) {
    res.status(400).json({ error: 'Please select travel start and end dates.' });
    return;
  }
  if (travelStyle.length < 2 || travelStyle.length > 60) {
    res.status(400).json({ error: 'Please choose a travel style.' });
    return;
  }
  if (bio.length < 6 || bio.length > 350) {
    res.status(400).json({ error: 'Please write a short trip plan note (6–350 characters).' });
    return;
  }
  if (contactNote.length < 2 || contactNote.length > 120) {
    res.status(400).json({ error: 'Please enter a contact preference or handle.' });
    return;
  }

  const mateId = `mate_${crypto.randomBytes(5).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const db = getDb();

  db.prepare(`
    INSERT INTO travel_mates (
      mate_id, user_id, host_name, destination, country, lat, lng,
      start_date, end_date, travel_style, spots_open, bio, contact_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    mateId,
    req.authUser!.user_id,
    req.authUser!.name,
    destination,
    country || null,
    lat,
    lng,
    startDate,
    endDate,
    travelStyle,
    spotsOpen,
    bio,
    contactNote,
    createdAt
  );

  const inserted = db
    .prepare('SELECT * FROM travel_mates WHERE mate_id = ?')
    .get(mateId) as unknown as TravelMateRow;

  res.status(201).json({ travelMate: mapRow(inserted) });
});

travelMateRouter.delete('/:mateId', requireAuth, (req: AuthedRequest, res: Response) => {
  const mateId = req.params.mateId;
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM travel_mates WHERE mate_id = ?')
    .get(mateId) as TravelMateRow | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Travel Mate listing not found.' });
    return;
  }

  if (existing.user_id !== req.authUser!.user_id && req.authUser!.role !== 'admin') {
    res.status(403).json({ error: 'You can only remove your own Travel Mate listing.' });
    return;
  }

  db.prepare('DELETE FROM travel_mates WHERE mate_id = ?').run(mateId);
  res.json({ ok: true, deletedMateId: mateId });
});
