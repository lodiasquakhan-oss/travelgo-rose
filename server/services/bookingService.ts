import crypto from 'node:crypto';
import { SIMULATED_TRAVEL_CATALOG } from '../../src/data/travelCatalog.ts';
import {
  convertFromUsd,
  formatAmountInCurrency,
  isSupportedCurrency,
} from '../../src/lib/currency.ts';
import type {
  BookingRecord,
  CurrencyCode,
  SnsNotification,
  TravelCategory,
  TravelListing,
} from '../../src/types/travel.ts';
import { getDb, type BookingRow, type UserRow } from '../db.ts';
import { publishSnsAlert } from './snsService.ts';

function toBookingRecord(row: BookingRow): BookingRecord {
  return {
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
    nights: row.nights || undefined,
    guests: row.guests,
    currency: isSupportedCurrency(row.currency) ? row.currency : 'USD',
    unitPrice: row.unit_price,
    totalPrice: row.total_price,
    status: row.status as BookingRecord['status'],
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at || undefined,
    cancellationReason: row.cancellation_reason || undefined,
    isDemoData: true,
  };
}

function getOverrideMap(): Map<string, number> {
  const db = getDb();
  const overrides = db
    .prepare('SELECT listing_id, available_count FROM inventory_overrides')
    .all() as unknown as { listing_id: string; available_count: number }[];
  const map = new Map<string, number>();
  for (const row of overrides) {
    map.set(row.listing_id, row.available_count);
  }
  return map;
}

function getLiveCatalog(): TravelListing[] {
  const overrideMap = getOverrideMap();
  return SIMULATED_TRAVEL_CATALOG.map((item) => ({
    ...item,
    availableCount: overrideMap.has(item.id)
      ? (overrideMap.get(item.id) as number)
      : item.availableCount,
  }));
}

function formatCityName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function buildDynamicListings(params: {
  category: TravelCategory;
  origin: string;
  destination: string;
  location: string;
}): TravelListing[] {
  const overrideMap = getOverrideMap();
  const db = getDb();
  const now = new Date().toISOString();

  if (params.category === 'hotel') {
    const city = formatCityName(params.location);
    const slug = crypto
      .createHash('sha1')
      .update(`hotel:${city.toLowerCase()}`)
      .digest('hex')
      .slice(0, 6)
      .toUpperCase();
    const seed = parseInt(slug, 16);

    const properties = [
      {
        suffix: '1',
        name: `Maison Rosé ${city}`,
        operator: `Collection Rosé ${city}`,
        room: 'Deluxe Terrace King Suite',
        amenities: ['Breakfast Included', 'Rooftop Lounge', 'Free Wi-Fi'],
        price: 165 + (seed % 90),
        capacity: 18,
        rating: 4.8,
      },
      {
        suffix: '2',
        name: `The Blush Grand ${city}`,
        operator: `${city} Boutique Stays`,
        room: 'Executive Garden Queen',
        amenities: ['Spa Access', '24h Concierge', 'High-Speed Wi-Fi'],
        price: 210 + (seed % 110),
        capacity: 22,
        rating: 4.9,
      },
      {
        suffix: '3',
        name: `Pink Pocket Hostel ${city}`,
        operator: 'Rose Nomad Budget Stays',
        room: 'Low-Budget Private Pod / Saver Room',
        amenities: ['Budget Friendly', 'Free Wi-Fi', 'Shared Kitchen & Lockers'],
        price: 18 + (seed % 24),
        capacity: 32,
        rating: 4.7,
      },
    ];

    return properties.map((p) => {
      const id = `DYN-HTL-${slug}-${p.suffix}`;
      const baseAvailable = Math.max(6, p.capacity - ((seed + Number(p.suffix)) % 8));
      const listing: TravelListing = {
        id,
        category: 'hotel',
        title: p.name,
        operator: p.operator,
        code: `${city.slice(0, 3).toUpperCase()}-${slug.slice(0, 3)}${p.suffix}`,
        location: city,
        cabinOrClass: p.room,
        amenities: p.amenities,
        price: p.price,
        priceUnit: 'night',
        totalCapacity: p.capacity,
        availableCount: overrideMap.has(id)
          ? (overrideMap.get(id) as number)
          : baseAvailable,
        rating: p.rating,
        isDemoData: true,
      };
      db.prepare(`
        INSERT OR IGNORE INTO dynamic_listings (listing_id, payload_json, created_at)
        VALUES (?, ?, ?)
      `).run(id, JSON.stringify({ ...listing, availableCount: baseAvailable }), now);
      return listing;
    });
  }

  const orig = params.origin ? formatCityName(params.origin) : 'Central Hub';
  const dest = params.destination ? formatCityName(params.destination) : 'Metro City';
  const slug = crypto
    .createHash('sha1')
    .update(`${params.category}:${orig.toLowerCase()}:${dest.toLowerCase()}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  const seed = parseInt(slug, 16);

  const presets: Record<
    Exclude<TravelCategory, 'hotel'>,
    Array<{
      operator: string;
      codePrefix: string;
      dep: string;
      arr: string;
      dur: string;
      cabin: string;
      amenities: string[];
      basePrice: number;
      cap: number;
    }>
  > = {
    flight: [
      {
        operator: 'Blush Lite Red-Eye',
        codePrefix: 'BL',
        dep: '23:10',
        arr: '01:30 +1',
        dur: '2h 20m · Red-Eye Saver',
        cabin: 'Low-Budget Cabin Bag Fare',
        amenities: ['7kg Cabin Bag', 'Off-Peak Night Fare', 'Web Check-in'],
        basePrice: 44 + (seed % 42),
        cap: 54,
      },
      {
        operator: 'Rosé Skyways',
        codePrefix: 'RS',
        dep: '08:15',
        arr: '10:40',
        dur: '2h 25m · Nonstop',
        cabin: 'Rose Economy Flex',
        amenities: ['Cabin Bag', '1 Checked Bag', 'Wi-Fi', 'Refreshments'],
        basePrice: 135 + (seed % 150),
        cap: 42,
      },
      {
        operator: 'Sakura Jet Express',
        codePrefix: 'SJ',
        dep: '19:45',
        arr: '22:10',
        dur: '2h 25m · Evening Direct',
        cabin: 'Petal Business Class',
        amenities: ['Priority Boarding', 'Lounge Access', '2 Checked Bags'],
        basePrice: 290 + (seed % 190),
        cap: 20,
      },
    ],
    train: [
      {
        operator: 'Sakura Budget Intercity',
        codePrefix: 'SB',
        dep: '21:40',
        arr: '05:55 +1',
        dur: '8h 15m · Overnight Budget Sleeper',
        cabin: 'Low-Budget 3E Sleeper',
        amenities: ['Overnight Saver (Saves Hotel)', 'Charging Port', '2 Bags Included'],
        basePrice: 15 + (seed % 20),
        cap: 90,
      },
      {
        operator: 'VelvetRail Express',
        codePrefix: 'VR',
        dep: '07:30',
        arr: '10:45',
        dur: '3h 15m · High-Speed',
        cabin: 'Standard Premier',
        amenities: ['City-Center Stations', 'Free Wi-Fi', 'Power Outlets'],
        basePrice: 58 + (seed % 55),
        cap: 72,
      },
      {
        operator: 'EuroRose Bullet Line',
        codePrefix: 'EB',
        dep: '17:50',
        arr: '20:40',
        dur: '2h 50m · Super Express',
        cabin: 'First Class Rose',
        amenities: ['At-Seat Dining', 'Lounge Access', 'Flexible Ticket'],
        basePrice: 105 + (seed % 70),
        cap: 48,
      },
    ],
    bus: [
      {
        operator: 'Rose Pocket Sleeper Bus',
        codePrefix: 'RP',
        dep: '22:30',
        arr: '05:15 +1',
        dur: '6h 45m · Overnight Budget Coach',
        cabin: 'Low-Budget Saver Seat / Sleeper',
        amenities: ['Lowest Off-Peak Fare', 'Saves 1 Hotel Night', 'Charging Port'],
        basePrice: 9 + (seed % 14),
        cap: 48,
      },
      {
        operator: 'VelvetLine Coaches',
        codePrefix: 'VL',
        dep: '07:00',
        arr: '11:30',
        dur: '4h 30m · Morning Express Coach',
        cabin: 'Executive Recliner',
        amenities: ['Free Wi-Fi', 'AC Power', 'Onboard Restroom'],
        basePrice: 22 + (seed % 22),
        cap: 44,
      },
      {
        operator: 'Pacific Blush Coach',
        codePrefix: 'PB',
        dep: '13:15',
        arr: '18:00',
        dur: '4h 45m · Midday Direct',
        cabin: 'Panoramic Upper Deck',
        amenities: ['USB-C Charging', 'Bottled Water', '2 Suitcases'],
        basePrice: 30 + (seed % 24),
        cap: 48,
      },
    ],
  };

  return presets[params.category].map((tpl, idx) => {
    const id = `DYN-${params.category.toUpperCase()}-${slug}-${idx + 1}`;
    const baseAvailable = Math.max(8, tpl.cap - ((seed + idx * 5) % 12));
    const listing: TravelListing = {
      id,
      category: params.category,
      title: `${orig} to ${dest}`,
      operator: tpl.operator,
      code: `${tpl.codePrefix} ${100 + ((seed + idx * 37) % 890)}`,
      origin: orig,
      destination: dest,
      departureTime: tpl.dep,
      arrivalTime: tpl.arr,
      duration: tpl.dur,
      cabinOrClass: tpl.cabin,
      amenities: tpl.amenities,
      price: tpl.basePrice,
      priceUnit: 'passenger',
      totalCapacity: tpl.cap,
      availableCount: overrideMap.has(id)
        ? (overrideMap.get(id) as number)
        : baseAvailable,
      rating: 4.7 + idx * 0.1,
      isDemoData: true,
    };

    db.prepare(`
      INSERT OR IGNORE INTO dynamic_listings (listing_id, payload_json, created_at)
      VALUES (?, ?, ?)
    `).run(id, JSON.stringify({ ...listing, availableCount: baseAvailable }), now);

    return listing;
  });
}

function findListingById(listingId: string): TravelListing | null {
  const overrideMap = getOverrideMap();
  const staticMatch = SIMULATED_TRAVEL_CATALOG.find((item) => item.id === listingId);
  if (staticMatch) {
    return {
      ...staticMatch,
      availableCount: overrideMap.has(staticMatch.id)
        ? (overrideMap.get(staticMatch.id) as number)
        : staticMatch.availableCount,
    };
  }

  const db = getDb();
  const dynRow = db
    .prepare('SELECT payload_json FROM dynamic_listings WHERE listing_id = ?')
    .get(listingId) as { payload_json: string } | undefined;

  if (!dynRow) return null;
  const parsed = JSON.parse(dynRow.payload_json) as TravelListing;
  return {
    ...parsed,
    availableCount: overrideMap.has(parsed.id)
      ? (overrideMap.get(parsed.id) as number)
      : parsed.availableCount,
  };
}

export function searchCatalog(params: {
  category: TravelCategory;
  origin?: string;
  destination?: string;
  location?: string;
  guests?: number;
}): TravelListing[] {
  const origin = (params.origin || '').trim();
  const destination = (params.destination || '').trim();
  const location = (params.location || '').trim();
  const guests = Math.max(1, params.guests || 1);

  const staticMatches = getLiveCatalog().filter((item) => {
    if (item.category !== params.category) return false;
    if (params.category === 'hotel') {
      if (
        location &&
        !(item.location || '').toLowerCase().includes(location.toLowerCase()) &&
        !item.title.toLowerCase().includes(location.toLowerCase())
      ) {
        return false;
      }
    } else {
      if (origin && !(item.origin || '').toLowerCase().includes(origin.toLowerCase())) {
        return false;
      }
      if (
        destination &&
        !(item.destination || '').toLowerCase().includes(destination.toLowerCase())
      ) {
        return false;
      }
    }
    return item.availableCount >= guests || item.availableCount > 0;
  });

  const hasCityFilter =
    params.category === 'hotel' ? Boolean(location) : Boolean(origin || destination);

  if (hasCityFilter && staticMatches.length === 0) {
    return buildDynamicListings({
      category: params.category,
      origin,
      destination,
      location,
    });
  }

  return staticMatches;
}

export function listUserBookings(userId: string): BookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as unknown as BookingRow[];
  return rows.map(toBookingRecord);
}

export function getBookingByIdForUser(
  bookingId: string,
  userId: string
): { status: 200; booking: BookingRecord } | { status: 403 | 404; error: string } {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM bookings WHERE booking_id = ?')
    .get(bookingId) as BookingRow | undefined;

  if (!row) {
    return { status: 404, error: 'Booking not found.' };
  }
  if (row.user_id !== userId) {
    return {
      status: 403,
      error: 'Access denied: you are not authorized to view another traveler’s booking.',
    };
  }
  return { status: 200, booking: toBookingRecord(row) };
}

function calculateNights(checkIn?: string, checkOut?: string): number {
  if (!checkIn || !checkOut) return 1;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? Math.min(diff, 30) : 1;
}

export function createUserBooking(
  user: UserRow,
  input: {
    listingId: string;
    guests: number;
    currency?: CurrencyCode;
    travelDate?: string;
    checkIn?: string;
    checkOut?: string;
  }
):
  | { status: 201; booking: BookingRecord; notification: SnsNotification | null }
  | { status: 400 | 404 | 409; error: string } {
  const db = getDb();
  const listing = findListingById(input.listingId);

  if (!listing) {
    return { status: 404, error: 'Selected travel listing was not found.' };
  }

  const guests = Math.max(1, Math.min(10, Number(input.guests || 1)));
  const currency: CurrencyCode = isSupportedCurrency(input.currency)
    ? input.currency
    : 'INR';

  if (listing.category !== 'hotel' && !input.travelDate) {
    return { status: 400, error: 'Please choose a travel date.' };
  }
  if (listing.category === 'hotel' && (!input.checkIn || !input.checkOut)) {
    return { status: 400, error: 'Please select check-in and check-out dates.' };
  }

  const unitsNeeded = listing.category === 'hotel' ? Math.ceil(guests / 2) : guests;
  const nights =
    listing.category === 'hotel' ? calculateNights(input.checkIn, input.checkOut) : null;
  const unitPriceInCurrency = convertFromUsd(listing.price, currency);
  const totalPrice =
    listing.category === 'hotel'
      ? unitPriceInCurrency * (nights || 1) * unitsNeeded
      : unitPriceInCurrency * guests;

  const bookingId = `TRV-${crypto.randomInt(100000, 999999)}`;
  const pk = `USER#${user.user_id}`;
  const sk = `BOOKING#${bookingId}`;
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE;');
  try {
    const overrideRow = db
      .prepare('SELECT available_count FROM inventory_overrides WHERE listing_id = ?')
      .get(listing.id) as { available_count: number } | undefined;

    const currentAvailable = overrideRow
      ? overrideRow.available_count
      : listing.availableCount;

    if (currentAvailable < unitsNeeded) {
      db.exec('ROLLBACK;');
      return {
        status: 409,
        error: `Only ${currentAvailable} ${listing.category === 'hotel' ? 'rooms' : 'seats'} remaining on this demonstration route.`,
      };
    }

    db.prepare(`
      INSERT INTO inventory_overrides (listing_id, available_count)
      VALUES (?, ?)
      ON CONFLICT(listing_id) DO UPDATE SET available_count = excluded.available_count
    `).run(listing.id, currentAvailable - unitsNeeded);

    db.prepare(`
      INSERT INTO bookings (
        booking_id, pk, sk, user_id, category, listing_id, title, operator, code,
        origin, destination, location, travel_date, check_in, check_out, nights,
        guests, currency, unit_price, total_price, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      bookingId,
      pk,
      sk,
      user.user_id,
      listing.category,
      listing.id,
      listing.title,
      listing.operator,
      listing.code,
      listing.origin || null,
      listing.destination || null,
      listing.location || null,
      input.travelDate || null,
      input.checkIn || null,
      input.checkOut || null,
      nights,
      guests,
      currency,
      unitPriceInCurrency,
      totalPrice,
      'CONFIRMED',
      now
    );

    let notification: SnsNotification | null = null;
    if (user.sns_subscribed) {
      const dateSummary =
        listing.category === 'hotel'
          ? `${input.checkIn} to ${input.checkOut}`
          : input.travelDate || 'Scheduled';
      const formattedTotal = formatAmountInCurrency(totalPrice, currency);
      notification = publishSnsAlert(
        user,
        'BOOKING_CONFIRMED',
        `TravelGo Rose — Booking Confirmed (${bookingId})`,
        `Your demonstration ${listing.category} booking ${bookingId} for ${listing.title} (${dateSummary}, ${guests} traveler(s)) is CONFIRMED. Total: ${formattedTotal} (${currency}). No sensitive customer credentials or personal details are exposed in this notification.`
      );
    }

    db.exec('COMMIT;');

    const created = db
      .prepare('SELECT * FROM bookings WHERE booking_id = ?')
      .get(bookingId) as unknown as BookingRow;
    return { status: 201, booking: toBookingRecord(created), notification };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function cancelUserBooking(
  bookingId: string,
  user: UserRow,
  reason: string
):
  | { status: 200; booking: BookingRecord; notification: SnsNotification | null }
  | { status: 403 | 404 | 409; error: string } {
  const db = getDb();
  const cleanReason = (reason || 'Cancelled by traveler').trim().slice(0, 200);

  db.exec('BEGIN IMMEDIATE;');
  try {
    const existing = db
      .prepare('SELECT * FROM bookings WHERE booking_id = ?')
      .get(bookingId) as BookingRow | undefined;

    if (!existing) {
      db.exec('ROLLBACK;');
      return { status: 404, error: 'Booking record not found.' };
    }

    if (existing.user_id !== user.user_id) {
      db.exec('ROLLBACK;');
      return {
        status: 403,
        error: 'Access denied: you cannot cancel another traveler’s booking.',
      };
    }

    const cancelledAt = new Date().toISOString();
    const updateResult = db
      .prepare(`
        UPDATE bookings
        SET status = 'CANCELLED', cancelled_at = ?, cancellation_reason = ?
        WHERE booking_id = ? AND user_id = ? AND status = 'CONFIRMED'
      `)
      .run(cancelledAt, cleanReason, bookingId, user.user_id);

    if (updateResult.changes === 0) {
      db.exec('ROLLBACK;');
      return {
        status: 409,
        error: 'ConditionalCheckFailed: This booking has already been cancelled.',
      };
    }

    const baseListing = findListingById(existing.listing_id);
    if (baseListing) {
      const unitsReturned =
        existing.category === 'hotel'
          ? Math.ceil(existing.guests / 2)
          : existing.guests;
      const restored = Math.min(
        baseListing.totalCapacity,
        baseListing.availableCount + unitsReturned
      );
      db.prepare(`
        INSERT INTO inventory_overrides (listing_id, available_count)
        VALUES (?, ?)
        ON CONFLICT(listing_id) DO UPDATE SET available_count = excluded.available_count
      `).run(baseListing.id, restored);
    }

    let notification: SnsNotification | null = null;
    if (user.sns_subscribed) {
      notification = publishSnsAlert(
        user,
        'BOOKING_CANCELLED',
        `TravelGo Rose — Booking Cancelled (${existing.booking_id})`,
        `Your demonstration booking ${existing.booking_id} for ${existing.title} has been updated to CANCELLED. Reason recorded. No sensitive customer details are included in this SNS notification.`
      );
    }

    db.exec('COMMIT;');

    const updated = db
      .prepare('SELECT * FROM bookings WHERE booking_id = ?')
      .get(bookingId) as unknown as BookingRow;
    return { status: 200, booking: toBookingRecord(updated), notification };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
