import { Router, type Response } from 'express';
import { isSupportedCurrency } from '../../src/lib/currency.ts';
import { requireAuth, type AuthedRequest } from '../auth.ts';
import {
  cancelUserBooking,
  createUserBooking,
  getBookingByIdForUser,
  listUserBookings,
} from '../services/bookingService.ts';

export const bookingRouter = Router();

bookingRouter.use(requireAuth);

bookingRouter.get('/', (req: AuthedRequest, res: Response) => {
  const bookings = listUserBookings(req.authUser!.user_id);
  res.json({ bookings });
});

bookingRouter.get('/:id', (req: AuthedRequest, res: Response) => {
  const result = getBookingByIdForUser(req.params.id, req.authUser!.user_id);
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ booking: result.booking });
});

bookingRouter.post('/', (req: AuthedRequest, res: Response) => {
  const listingId =
    typeof req.body?.listingId === 'string' ? req.body.listingId.trim() : '';
  const guests = Number(req.body?.guests || 1);
  const currency = isSupportedCurrency(req.body?.currency)
    ? req.body.currency
    : 'INR';
  const travelDate =
    typeof req.body?.travelDate === 'string' ? req.body.travelDate : undefined;
  const checkIn =
    typeof req.body?.checkIn === 'string' ? req.body.checkIn : undefined;
  const checkOut =
    typeof req.body?.checkOut === 'string' ? req.body.checkOut : undefined;

  if (!listingId) {
    res.status(400).json({ error: 'listingId is required.' });
    return;
  }

  const result = createUserBooking(req.authUser!, {
    listingId,
    guests,
    currency,
    travelDate,
    checkIn,
    checkOut,
  });

  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.status(201).json({
    booking: result.booking,
    notification: result.notification,
  });
});

bookingRouter.post('/:id/cancel', (req: AuthedRequest, res: Response) => {
  const reason =
    typeof req.body?.reason === 'string'
      ? req.body.reason
      : 'Cancelled by traveler';

  const result = cancelUserBooking(req.params.id, req.authUser!, reason);
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.json({
    booking: result.booking,
    notification: result.notification,
  });
});
