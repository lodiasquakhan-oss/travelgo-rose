import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const CONFIG = {
  port: Number(process.env.PORT || 3000),
  sessionCookieName: 'travelgo_session',
  sessionSecret:
    process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
      ? process.env.SESSION_SECRET.trim()
      : crypto.randomBytes(32).toString('hex'),
  sessionTtlMs: 1000 * 60 * 60 * 24 * 7,
  adminEmail: (process.env.ADMIN_EMAIL || 'lodiasquakhan@gmail.com')
    .trim()
    .toLowerCase(),
  adminPasscode: (process.env.ADMIN_PASSCODE || '').trim(),
  appUrl: (process.env.APP_URL || '').trim(),
  googleMapsApiKey: (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim(),
  snsTopicArn:
    process.env.SNS_TOPIC_ARN ||
    'arn:aws:sns:us-east-1:000000000000:travelgo-rose-bookings',
  dataDir: path.join(ROOT_DIR, 'data'),
  sqlitePath: path.join(ROOT_DIR, 'data', 'travelgo.sqlite'),
  distDir: path.join(ROOT_DIR, 'dist'),
};
