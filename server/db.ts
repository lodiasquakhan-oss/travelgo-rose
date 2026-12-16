import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';
import { CONFIG } from './config.ts';

export interface UserRow {
  user_id: string;
  pk: string;
  sk: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  sns_subscribed: number;
  created_at: string;
}

export interface TravelMateRow {
  mate_id: string;
  user_id: string;
  host_name: string;
  destination: string;
  country: string | null;
  lat: number;
  lng: number;
  start_date: string;
  end_date: string;
  travel_style: string;
  spots_open: number;
  bio: string;
  contact_note: string;
  created_at: string;
}

export interface BookingRow {
  booking_id: string;
  pk: string;
  sk: string;
  user_id: string;
  category: string;
  listing_id: string;
  title: string;
  operator: string;
  code: string;
  origin: string | null;
  destination: string | null;
  location: string | null;
  travel_date: string | null;
  check_in: string | null;
  check_out: string | null;
  nights: number | null;
  guests: number;
  currency: string;
  unit_price: number;
  total_price: number;
  status: string;
  created_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
}

export interface NotificationRow {
  id: string;
  pk: string;
  sk: string;
  user_id: string;
  topic_arn: string;
  event_type: string;
  subject: string;
  message: string;
  recipient_masked: string;
  sent_at: string;
}

export interface AvatarProfileRow {
  user_id: string;
  display_name: string;
  home_city: string;
  current_destination: string;
  travel_vibe: string;
  bio: string;
  avatar_json: string;
  looking_to_meet: number;
  updated_at: string;
}

export interface MeetupConnectionRow {
  connection_id: string;
  from_user_id: string;
  to_user_id: string;
  message: string;
  status: string;
  created_at: string;
}

export interface MeetupMessageRow {
  message_id: string;
  room_id: string;
  sender_user_id: string;
  sender_name: string;
  sender_avatar_json: string;
  text: string;
  created_at: string;
}

let dbInstance: DatabaseSync | null = null;

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return 'traveler@***';
  return `${local.slice(0, 2)}***@${domain}`;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(CONFIG.dataDir)) {
    fs.mkdirSync(CONFIG.dataDir, { recursive: true });
  }

  const db = new DatabaseSync(CONFIG.sqlitePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      pk TEXT UNIQUE NOT NULL,
      sk TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'traveler',
      sns_subscribed INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      booking_id TEXT PRIMARY KEY,
      pk TEXT NOT NULL,
      sk TEXT NOT NULL,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL,
      listing_id TEXT NOT NULL,
      title TEXT NOT NULL,
      operator TEXT NOT NULL,
      code TEXT NOT NULL,
      origin TEXT,
      destination TEXT,
      location TEXT,
      travel_date TEXT,
      check_in TEXT,
      check_out TEXT,
      nights INTEGER,
      guests INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      cancelled_at TEXT,
      cancellation_reason TEXT,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_user_created
      ON bookings(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      pk TEXT NOT NULL,
      sk TEXT NOT NULL,
      user_id TEXT NOT NULL,
      topic_arn TEXT NOT NULL,
      event_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      recipient_masked TEXT NOT NULL,
      sent_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user_sent
      ON notifications(user_id, sent_at DESC);

    CREATE TABLE IF NOT EXISTS inventory_overrides (
      listing_id TEXT PRIMARY KEY,
      available_count INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dynamic_listings (
      listing_id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS travel_mates (
      mate_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      host_name TEXT NOT NULL,
      destination TEXT NOT NULL,
      country TEXT,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      travel_style TEXT NOT NULL,
      spots_open INTEGER NOT NULL DEFAULT 1,
      bio TEXT NOT NULL,
      contact_note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_travel_mates_created
      ON travel_mates(created_at DESC);

    CREATE TABLE IF NOT EXISTS avatar_profiles (
      user_id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      home_city TEXT NOT NULL,
      current_destination TEXT NOT NULL,
      travel_vibe TEXT NOT NULL,
      bio TEXT NOT NULL,
      avatar_json TEXT NOT NULL,
      looking_to_meet INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    );

    CREATE TABLE IF NOT EXISTS meetup_connections (
      connection_id TEXT PRIMARY KEY,
      from_user_id TEXT NOT NULL,
      to_user_id TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT NOT NULL,
      FOREIGN KEY (from_user_id) REFERENCES users(user_id),
      FOREIGN KEY (to_user_id) REFERENCES users(user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_meetup_connections_users
      ON meetup_connections(from_user_id, to_user_id);

    CREATE TABLE IF NOT EXISTS meetup_messages (
      message_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      sender_user_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_avatar_json TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (sender_user_id) REFERENCES users(user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_meetup_messages_room_time
      ON meetup_messages(room_id, created_at ASC);
  `);

  const userCols = db
    .prepare('PRAGMA table_info(users)')
    .all() as unknown as { name: string }[];
  if (!userCols.some((c) => c.name === 'role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'traveler';");
  }

  const bookingCols = db
    .prepare('PRAGMA table_info(bookings)')
    .all() as unknown as { name: string }[];
  if (!bookingCols.some((c) => c.name === 'currency')) {
    db.exec("ALTER TABLE bookings ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';");
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM users')
    .get() as { count: number };

  if (countRow.count === 0) {
    const demoUserId = 'usr_demo_rose_01';
    const demoEmail = 'demo@travelgorose.com';
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (user_id, pk, sk, name, email, password_hash, sns_subscribed, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      demoUserId,
      `USER#${demoEmail}`,
      'PROFILE',
      'Clara Vance',
      demoEmail,
      hashPassword('RoseTravel2026!'),
      1,
      now
    );

    db.prepare(`
      INSERT INTO bookings (
        booking_id, pk, sk, user_id, category, listing_id, title, operator, code,
        origin, destination, travel_date, guests, unit_price, total_price, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'TRV-482910',
      `USER#${demoUserId}`,
      'BOOKING#TRV-482910',
      demoUserId,
      'train',
      'TRN-201',
      'London St Pancras to Paris Nord',
      'EuroRose High-Speed',
      'ER 9014',
      'London',
      'Paris',
      '2027-02-14',
      2,
      145,
      290,
      'CONFIRMED',
      now
    );

    db.prepare(`
      INSERT INTO inventory_overrides (listing_id, available_count)
      VALUES (?, ?)
      ON CONFLICT(listing_id) DO UPDATE SET available_count = excluded.available_count
    `).run('TRN-201', 29);

    db.prepare(`
      INSERT INTO notifications (
        id, pk, sk, user_id, topic_arn, event_type, subject, message, recipient_masked, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'sns_seed_01',
      `USER#${demoUserId}`,
      `SNS#${now}#sns_seed_01`,
      demoUserId,
      CONFIG.snsTopicArn,
      'BOOKING_CONFIRMED',
      'TravelGo Rose — Booking Confirmed (TRV-482910)',
      'Your demonstration booking TRV-482910 for London St Pancras to Paris Nord (2027-02-14, 2 travelers) is CONFIRMED. No sensitive customer details are included in this SNS notification.',
      maskEmail(demoEmail),
      now
    );
  }

  const avatarCountRow = db
    .prepare('SELECT COUNT(*) AS count FROM avatar_profiles')
    .get() as { count: number };
  const demoExists = db
    .prepare('SELECT user_id FROM users WHERE user_id = ?')
    .get('usr_demo_rose_01') as { user_id: string } | undefined;

  if (avatarCountRow.count === 0 && demoExists) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT OR IGNORE INTO avatar_profiles (
        user_id, display_name, home_city, current_destination, travel_vibe, bio, avatar_json, looking_to_meet, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'usr_demo_rose_01',
      'Clara Vance',
      'London',
      'Jaipur & Paris',
      'City & Food Explorer',
      'Looking to explore heritage landmarks at sunrise, swap low-budget bus routes, and share street food.',
      JSON.stringify({
        skinTone: '#F2C6A0',
        hairStyle: 'waves',
        hairColor: '#5B3224',
        outfitStyle: 'trench',
        outfitColor: '#DB2777',
        accessory: 'sunglasses',
        backdrop: 'blush',
        mood: 'Ready to explore',
      }),
      1,
      now
    );
  }

  dbInstance = db;
  return db;
}
