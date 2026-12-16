import { convertFromUsd, formatAmountInCurrency } from './currency.ts';
import type { CurrencyCode } from '../types/travel.ts';

export interface TravelTimingGuide {
  destinationLabel: string;
  climateZone: string;
  bestMonths: string;
  cheapestMonths: string;
  avoidNote: string;
  bestDayWindow: string;
  bestTimeOfDaySightseeing: string;
  bestTimeOfDayTransit: string;
  savingTip: string;
  dailyBudgetFormatted: {
    stay: string;
    foodAndLocalTransit: string;
    activities: string;
    total: string;
  };
}

function getZoneProfile(lat: number, nameLower: string): {
  climateZone: string;
  bestMonths: string;
  cheapestMonths: string;
  avoidNote: string;
  dailyBaseUsd: { stay: number; food: number; activities: number };
} {
  const absLat = Math.abs(lat);
  const isNorth = lat >= 0;

  const isIndiaOrSouthAsia =
    nameLower.includes('india') ||
    nameLower.includes('delhi') ||
    nameLower.includes('jaipur') ||
    nameLower.includes('mumbai') ||
    nameLower.includes('goa') ||
    nameLower.includes('pune') ||
    nameLower.includes('hyderabad') ||
    nameLower.includes('bengaluru') ||
    nameLower.includes('bangalore') ||
    nameLower.includes('agra') ||
    nameLower.includes('varanasi') ||
    nameLower.includes('mysuru') ||
    nameLower.includes('kerala');

  if (isIndiaOrSouthAsia) {
    return {
      climateZone: 'South Asian Monsoon & Winter Belt',
      bestMonths: 'October – March (cool, dry skies)',
      cheapestMonths: 'July – September & April (up to 35% cheaper)',
      avoidNote: 'Peak heat in May–June; pack rain gear for July monsoon.',
      dailyBaseUsd: { stay: 14, food: 8, activities: 6 },
    };
  }

  if (absLat <= 23.5) {
    return {
      climateZone: 'Tropical & Coastal Belt',
      bestMonths: isNorth
        ? 'November – March (dry, breezy weather)'
        : 'May – September (dry southern season)',
      cheapestMonths: isNorth
        ? 'May – June & September – October (shoulder deals)'
        : 'February – April & November (off-peak fares)',
      avoidNote: 'Afternoon humidity peaks 12:00–15:30; plan indoor stops then.',
      dailyBaseUsd: { stay: 20, food: 11, activities: 8 },
    };
  }

  if (absLat <= 48) {
    return {
      climateZone: isNorth ? 'Northern Temperate' : 'Southern Temperate',
      bestMonths: isNorth
        ? 'April – May & September – October (mild, fewer crowds)'
        : 'October – November & March – April (pleasant spring/autumn)',
      cheapestMonths: isNorth
        ? 'November – March (excluding holidays; lowest hotel rates)'
        : 'May – August (cool winter off-peak savings)',
      avoidNote: isNorth
        ? 'July–August carries highest peak fares and crowds.'
        : 'December–January has peak coastal pricing.',
      dailyBaseUsd: { stay: 28, food: 16, activities: 10 },
    };
  }

  return {
    climateZone: 'Cool Northern / High-Latitude',
    bestMonths: isNorth
      ? 'June – August (long daylight hours)'
      : 'December – February (mildest temperatures)',
    cheapestMonths: isNorth
      ? 'April – May & September – October (shoulder savings)'
      : 'March – April & October – November',
    avoidNote: 'Short winter daylight; pack insulated layers outside peak summer.',
    dailyBaseUsd: { stay: 32, food: 18, activities: 11 },
  };
}

export function buildTravelTimingGuide(params: {
  destinationName: string;
  lat: number;
  currency: CurrencyCode;
}): TravelTimingGuide {
  const cleanName = params.destinationName || 'Your Destination';
  const profile = getZoneProfile(params.lat, cleanName.toLowerCase());

  const stayConverted = convertFromUsd(profile.dailyBaseUsd.stay, params.currency);
  const foodConverted = convertFromUsd(profile.dailyBaseUsd.food, params.currency);
  const actConverted = convertFromUsd(profile.dailyBaseUsd.activities, params.currency);
  const totalConverted = stayConverted + foodConverted + actConverted;

  return {
    destinationLabel: cleanName,
    climateZone: profile.climateZone,
    bestMonths: profile.bestMonths,
    cheapestMonths: profile.cheapestMonths,
    avoidNote: profile.avoidNote,
    bestDayWindow: 'Tuesday – Thursday departures (15–30% lower fares than Friday/Sunday)',
    bestTimeOfDaySightseeing:
      '06:30 – 09:30 AM for famous landmarks (fewer crowds, soft light) & 17:00 – 19:00 sunset',
    bestTimeOfDayTransit:
      '21:30 – 06:00 overnight AC sleeper buses/trains (saves a hotel night) or 11:00 – 15:00 off-peak rides',
    savingTip:
      'Book an overnight sleeper coach or morning train, stay in central guesthouses, and eat at local markets away from main monument gates.',
    dailyBudgetFormatted: {
      stay: formatAmountInCurrency(stayConverted, params.currency),
      foodAndLocalTransit: formatAmountInCurrency(foodConverted, params.currency),
      activities: formatAmountInCurrency(actConverted, params.currency),
      total: formatAmountInCurrency(totalConverted, params.currency),
    },
  };
}

export function getDepartureWindowTip(departureTime?: string, category?: string): string {
  if (category === 'hotel') {
    return 'Check-in mid-week (Tue–Thu) for up to 25% lower nightly rates';
  }
  if (!departureTime) {
    return 'Book mid-week off-peak slots to save on fares';
  }
  const hour = Number(departureTime.split(':')[0]);
  if (Number.isNaN(hour)) {
    return 'Flexible timing option';
  }
  if (hour >= 20 || hour < 5) {
    return 'Overnight Saver · Saves 1 hotel night & beats daytime traffic';
  }
  if (hour >= 5 && hour < 10) {
    return 'Early Morning Window · Cool arrival & full day for landmarks';
  }
  if (hour >= 10 && hour < 16) {
    return 'Midday Off-Peak · Lighter terminal queues & steady pricing';
  }
  return 'Evening Departure · Great after-work connection';
}
