import { Router, type Request, type Response } from 'express';
import { requireAdmin, requireAuth, toPublicUser, type AuthedRequest } from '../auth.ts';
import { CONFIG } from '../config.ts';
import { getDb, type BookingRow, type TravelMateRow, type UserRow } from '../db.ts';
import { isSupportedCurrency } from '../../src/lib/currency.ts';
import type { TravelCategory } from '../../src/types/travel.ts';

export const adminRouter = Router();

function resolveWebsiteUrls(req: Request): {
  officialWebsiteUrl: string;
  sharedWebsiteUrl: string;
} {
  const protoHeader = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const proto = protoHeader.split(',')[0].trim();
  const hostHeader = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  const requestOrigin = hostHeader ? `${proto}://${hostHeader}` : '';

  const officialWebsiteUrl = CONFIG.appUrl || requestOrigin || 'http://localhost:3000';
  const sharedWebsiteUrl = officialWebsiteUrl.includes('ais-dev-')
    ? officialWebsiteUrl.replace('ais-dev-', 'ais-pre-')
    : officialWebsiteUrl;

  return { officialWebsiteUrl, sharedWebsiteUrl };
}

adminRouter.get('/site-info', (req: Request, res: Response) => {
  const urls = resolveWebsiteUrls(req);
  res.json({
    ...urls,
    adminEmail: CONFIG.adminEmail,
  });
});

adminRouter.get(
  '/overview',
  requireAuth,
  requireAdmin,
  (req: AuthedRequest, res: Response) => {
    const db = getDb();
    const { officialWebsiteUrl, sharedWebsiteUrl } = resolveWebsiteUrls(req);

    const userRows = db
      .prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 100')
      .all() as unknown as UserRow[];

    const bookingRows = db
      .prepare(`
        SELECT b.*, u.email AS traveler_email, u.name AS traveler_name
        FROM bookings b
        LEFT JOIN users u ON u.user_id = b.user_id
        ORDER BY b.created_at DESC
        LIMIT 100
      `)
      .all() as unknown as (BookingRow & {
      traveler_email?: string;
      traveler_name?: string;
    })[];

    const mateRows = db
      .prepare('SELECT * FROM travel_mates ORDER BY created_at DESC LIMIT 100')
      .all() as unknown as TravelMateRow[];

    const statsRow = db
      .prepare(`
        SELECT
          (SELECT COUNT(*) FROM users) AS totalUsers,
          (SELECT COUNT(*) FROM bookings) AS totalBookings,
          (SELECT COUNT(*) FROM bookings WHERE status = 'CONFIRMED') AS confirmedBookings,
          (SELECT COUNT(*) FROM bookings WHERE status = 'CANCELLED') AS cancelledBookings,
          (SELECT COUNT(*) FROM travel_mates) AS totalTravelMates
      `)
      .get() as {
      totalUsers: number;
      totalBookings: number;
      confirmedBookings: number;
      cancelledBookings: number;
      totalTravelMates: number;
    };

    res.json({
      officialWebsiteUrl,
      sharedWebsiteUrl,
      adminEmail: CONFIG.adminEmail,
      stats: statsRow,
      users: userRows.map(toPublicUser),
      bookings: bookingRows.map((row) => ({
        pk: row.pk,
        sk: row.sk,
        bookingId: row.booking_id,
        userId: row.user_id,
        category: row.category as TravelCategory,
        listingId: row.listing_id,
        title: row.title,
        operator: row.operator,
        code: row.code,
        origin: row.origin || undefined,
        destination: row.destination || undefined,
        location: row.location || undefined,
        travelDate: row.travel_date || undefined,
        checkIn: row.check_in || undefined,
        checkOut: row.check_out || undefined,
        nights: row.nights ?? undefined,
        guests: row.guests,
        currency: isSupportedCurrency(row.currency) ? row.currency : 'USD',
        unitPrice: row.unit_price,
        totalPrice: row.total_price,
        status: row.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED',
        createdAt: row.created_at,
        cancelledAt: row.cancelled_at || undefined,
        cancellationReason: row.cancellation_reason || undefined,
        isDemoData: true as const,
        travelerEmail: row.traveler_email,
        travelerName: row.traveler_name,
      })),
      travelMates: mateRows.map((m) => ({
        mateId: m.mate_id,
        userId: m.user_id,
        hostName: m.host_name,
        destination: m.destination,
        country: m.country || '',
        lat: m.lat,
        lng: m.lng,
        startDate: m.start_date,
        endDate: m.end_date,
        travelStyle: m.travel_style,
        spotsOpen: m.spots_open,
        bio: m.bio,
        contactNote: m.contact_note,
        createdAt: m.created_at,
      })),
    });
  }
);

adminRouter.delete(
  '/travel-mates/:mateId',
  requireAuth,
  requireAdmin,
  (req: AuthedRequest, res: Response) => {
    const mateId = req.params.mateId;
    const db = getDb();
    const info = db
      .prepare('DELETE FROM travel_mates WHERE mate_id = ?')
      .run(mateId);

    if (info.changes === 0) {
      res.status(404).json({ error: 'Travel Mate listing not found.' });
      return;
    }

    res.json({ ok: true, deletedMateId: mateId });
  }
);
