import { Router, type Request, type Response } from 'express';
import type { TravelCategory } from '../../src/types/travel.ts';
import { searchCatalog } from '../services/bookingService.ts';

export const travelRouter = Router();

const VALID_CATEGORIES: TravelCategory[] = ['flight', 'train', 'bus', 'hotel'];

travelRouter.get('/', (req: Request, res: Response) => {
  const category = String(req.query.category || 'flight') as TravelCategory;
  if (!VALID_CATEGORIES.includes(category)) {
    res.status(400).json({ error: 'Invalid travel category.' });
    return;
  }

  const origin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
  const destination =
    typeof req.query.destination === 'string' ? req.query.destination : undefined;
  const location =
    typeof req.query.location === 'string' ? req.query.location : undefined;
  const guests = Math.max(1, Number(req.query.guests || 1));

  const results = searchCatalog({
    category,
    origin,
    destination,
    location,
    guests,
  });

  res.json({
    category,
    isDemoData: true,
    count: results.length,
    results,
  });
});
