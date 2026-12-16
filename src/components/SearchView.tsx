import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Info, Search, Wallet } from 'lucide-react';
import { createBooking, searchTravel } from '../lib/api.ts';
import {
  convertFromUsd,
  formatAmountInCurrency,
  formatConvertedPrice,
} from '../lib/currency.ts';
import { getDepartureWindowTip } from '../lib/travelTiming.ts';
import type {
  BookingRecord,
  CurrencyCode,
  SearchQuery,
  SnsNotification,
  TravelCategory,
  TravelListing,
  UserPublic,
} from '../types/travel.ts';
import { CurrencySelector } from './CurrencySelector.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface SearchViewProps {
  initialQuery: SearchQuery;
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  user: UserPublic | null;
  onRequireAuth: () => void;
  onBookingConfirmed: (
    booking: BookingRecord,
    notification: SnsNotification | null
  ) => void;
}

const CATEGORY_IMAGE_MAP: Record<TravelCategory, string> = {
  flight: '/src/assets/images/category_flights_rose_1797409967003.jpg',
  train: '/src/assets/images/category_trains_rose_1797409968447.jpg',
  bus: '/src/assets/images/category_buses_rose_1797409968578.jpg',
  hotel: '/src/assets/images/category_hotels_rose_1797409966994.jpg',
};

export const SearchView: React.FC<SearchViewProps> = ({
  initialQuery,
  currency,
  onCurrencyChange,
  user,
  onRequireAuth,
  onBookingConfirmed,
}) => {
  const [category, setCategory] = useState<TravelCategory>(initialQuery.category);
  const [origin, setOrigin] = useState(initialQuery.origin || '');
  const [destination, setDestination] = useState(initialQuery.destination || '');
  const [location, setLocation] = useState(initialQuery.location || '');
  const [travelDate, setTravelDate] = useState(initialQuery.date || '2027-02-14');
  const [checkIn, setCheckIn] = useState(initialQuery.checkIn || '2027-02-14');
  const [checkOut, setCheckOut] = useState(initialQuery.checkOut || '2027-02-17');
  const [guests, setGuests] = useState(initialQuery.guests || 1);
  const [budgetOnly, setBudgetOnly] = useState(Boolean(initialQuery.budgetOnly));
  const [sortOrder, setSortOrder] = useState<'price_asc' | 'rating_desc'>(
    initialQuery.budgetOnly ? 'price_asc' : 'price_asc'
  );

  const [results, setResults] = useState<TravelListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedListing, setSelectedListing] = useState<TravelListing | null>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  const runSearch = async (override?: Partial<SearchQuery>) => {
    const cat = override?.category ?? category;
    const orig = override?.origin !== undefined ? override.origin : origin;
    const dest = override?.destination !== undefined ? override.destination : destination;
    const loc = override?.location !== undefined ? override.location : location;
    const dt = override?.date !== undefined ? override.date : travelDate;
    const ci = override?.checkIn !== undefined ? override.checkIn : checkIn;
    const co = override?.checkOut !== undefined ? override.checkOut : checkOut;
    const g = override?.guests !== undefined ? override.guests : guests;

    setLoading(true);
    setError('');
    try {
      const data = await searchTravel({
        category: cat,
        origin: cat === 'hotel' ? undefined : orig,
        destination: cat === 'hotel' ? undefined : dest,
        location: cat === 'hotel' ? loc : undefined,
        date: cat === 'hotel' ? undefined : dt,
        checkIn: cat === 'hotel' ? ci : undefined,
        checkOut: cat === 'hotel' ? co : undefined,
        guests: g,
      });
      setResults(data.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load travel results.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const nextOrig = initialQuery.origin || '';
    const nextDest = initialQuery.destination || '';
    const nextLoc = initialQuery.location || '';
    const nextDate = initialQuery.date || '2027-02-14';
    const nextCheckIn = initialQuery.checkIn || '2027-02-14';
    const nextCheckOut = initialQuery.checkOut || '2027-02-17';
    const nextGuests = initialQuery.guests || 1;

    setCategory(initialQuery.category);
    setOrigin(nextOrig);
    setDestination(nextDest);
    setLocation(nextLoc);
    setTravelDate(nextDate);
    setCheckIn(nextCheckIn);
    setCheckOut(nextCheckOut);
    setGuests(nextGuests);
    setBudgetOnly(Boolean(initialQuery.budgetOnly));
    if (initialQuery.budgetOnly) {
      setSortOrder('price_asc');
    }

    runSearch({
      category: initialQuery.category,
      origin: nextOrig,
      destination: nextDest,
      location: nextLoc,
      date: nextDate,
      checkIn: nextCheckIn,
      checkOut: nextCheckOut,
      guests: nextGuests,
    });
  }, [initialQuery]);

  const handleCategoryChange = (nextCat: TravelCategory) => {
    setCategory(nextCat);
    runSearch({ category: nextCat });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch();
  };

  const calculateNights = () => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? Math.min(diff, 30) : 1;
  };

  const computeEstimatedTotalInCurrency = (item: TravelListing) => {
    const unitConverted = convertFromUsd(item.price, currency);
    if (item.category === 'hotel') {
      const rooms = Math.ceil(guests / 2);
      return unitConverted * calculateNights() * rooms;
    }
    return unitConverted * guests;
  };

  const isLowBudgetListing = (item: TravelListing) => {
    const limit = item.category === 'hotel' ? 50 : 48;
    return (
      item.price <= limit ||
      item.cabinOrClass.toLowerCase().includes('low-budget') ||
      item.cabinOrClass.toLowerCase().includes('budget')
    );
  };

  const visibleResults = useMemo(() => {
    const base = budgetOnly ? results.filter(isLowBudgetListing) : results;
    const effective = budgetOnly && base.length === 0 ? results : base;
    return [...effective].sort((a, b) =>
      sortOrder === 'price_asc' ? a.price - b.price : b.rating - a.rating
    );
  }, [results, budgetOnly, sortOrder]);

  const categoryTimingHint = useMemo(() => {
    switch (category) {
      case 'bus':
        return 'Best time for low-budget buses: 21:30–23:30 overnight sleepers (save a hotel night) or 06:00–07:30 AM coaches; Tue–Thu rides run up to 25% cheaper.';
      case 'train':
        return 'Best time for low-budget trains: overnight 3E/Sleeper departures and mid-week Tue–Thu slots offer lower fares and cool morning arrivals at tourist sites.';
      case 'flight':
        return 'Best time for low-budget flights: late-night red-eye (22:30–05:00) and Tuesday/Wednesday departures offer the lowest cabin-bag saver fares.';
      case 'hotel':
        return 'Best time for low-budget stays: Sunday–Thursday check-ins and shoulder months (Apr–May, Sep–Nov) cut hostel & guesthouse rates by 20–35%.';
    }
  }, [category]);

  const handleConfirmBooking = async () => {
    if (!selectedListing) return;
    if (!user) {
      onRequireAuth();
      return;
    }

    setBookingSubmitting(true);
    setBookingError('');
    try {
      const { booking, notification } = await createBooking({
        listingId: selectedListing.id,
        guests,
        currency,
        travelDate: selectedListing.category === 'hotel' ? undefined : travelDate,
        checkIn: selectedListing.category === 'hotel' ? checkIn : undefined,
        checkOut: selectedListing.category === 'hotel' ? checkOut : undefined,
      });
      setSelectedListing(null);
      onBookingConfirmed(booking, notification);
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : 'Unable to confirm your booking.'
      );
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Header & Currency Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#F5C6DB] pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824]">
            Search Travel Services
          </h1>
          <p className="text-sm text-[#7A3B5B]">
            Filter buses, trains, flights, and hotels using simulated demonstration inventory.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-[#F5C6DB] rounded-xl px-3 py-1.5">
            <CurrencySelector currency={currency} onChange={onCurrencyChange} />
          </div>
          <div className="flex items-center gap-2 bg-[#FCE7F1] border border-[#F5C6DB] rounded-xl px-4 py-2.5 text-xs text-[#7A3B5B]">
            <Info className="w-4 h-4 text-[#BE185D] shrink-0" />
            <span>Demonstration data only</span>
          </div>
        </div>
      </div>

      {/* Category Switcher + Search Form */}
      <div className="bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-2 bg-[#FCE7F1] p-1.5 rounded-xl">
          {(
            [
              { key: 'flight', label: 'Flights' },
              { key: 'train', label: 'Trains' },
              { key: 'bus', label: 'Buses' },
              { key: 'hotel', label: 'Hotels' },
            ] as { key: TravelCategory; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleCategoryChange(tab.key)}
              className={`flex-1 min-w-[96px] py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === tab.key
                  ? 'bg-[#DB2777] text-white'
                  : 'text-[#7A3B5B] hover:text-[#3D0824]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {category === 'hotel' ? (
            <>
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Hotel Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Paris, Kyoto, New York, London, Tokyo"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Check-in Date
                </label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Check-out Date
                </label>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                />
              </div>
              <div className="md:col-span-2 flex gap-2">
                <div className="w-20">
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                    Guests
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-11 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <button
                  type="submit"
                  className="flex-1 h-11 px-4 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Go</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Origin
                </label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="Any origin city"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Destination
                </label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Any destination city"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                  Travel Date
                </label>
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                />
              </div>
              <div className="md:col-span-3 flex gap-2">
                <div className="w-24">
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                    Travelers
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-11 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <button
                  type="submit"
                  className="flex-1 h-11 px-4 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Search</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Budget Filter, Sort & Best Time Guide */}
      <div className="bg-[#FCE7F1]/70 border border-[#F5C6DB] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Clock className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
          <p className="text-xs text-[#3D0824] leading-relaxed">{categoryTimingHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setBudgetOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              budgetOnly
                ? 'bg-[#DB2777] text-white'
                : 'bg-white border border-[#F5C6DB] text-[#3D0824] hover:border-[#DB2777]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{budgetOnly ? 'Low-Budget Mode: On' : 'Low-Budget Deals Only'}</span>
          </button>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'price_asc' | 'rating_desc')}
            aria-label="Sort travel results"
            className="h-9 px-3 rounded-lg bg-white border border-[#F5C6DB] text-xs font-medium text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
          >
            <option value="price_asc">Lowest Price First</option>
            <option value="rating_desc">Highest Rated First</option>
          </select>
        </div>
      </div>

      {/* Results List */}
      {error && (
        <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-4 text-sm text-[#831843]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-32 rounded-2xl bg-white border border-[#F5C6DB] animate-pulse"
            />
          ))}
        </div>
      ) : visibleResults.length === 0 ? (
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-10 text-center space-y-3">
          <h3 className="text-lg font-semibold text-[#3D0824]">
            No matching demonstration routes found
          </h3>
          <p className="text-sm text-[#7A3B5B]">
            Clear your city filter to view all available simulated {category} options.
          </p>
          <button
            type="button"
            onClick={() => {
              setOrigin('');
              setDestination('');
              setLocation('');
              setBudgetOnly(false);
              runSearch({ origin: '', destination: '', location: '' });
            }}
            className="px-4 py-2 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Show All {category === 'bus' ? 'Buses' : `${category}s`}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-[#7A3B5B] tabular-nums">
            Showing {visibleResults.length} simulated {category} option
            {visibleResults.length === 1 ? '' : 's'}
            {budgetOnly ? ' · Low-Budget Saver View' : ''}
          </p>

          {visibleResults.map((item) => {
            const total = computeEstimatedTotalInCurrency(item);
            const unitsNeeded = item.category === 'hotel' ? Math.ceil(guests / 2) : guests;
            const insufficient = item.availableCount < unitsNeeded;
            const isBudgetPick = isLowBudgetListing(item);
            const timingTip = getDepartureWindowTip(item.departureTime, item.category);

            return (
              <div
                key={item.id}
                className="bg-white border border-[#F5C6DB] rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center flex-1">
                  <div className="w-full sm:w-32 h-24 rounded-xl overflow-hidden bg-[#FCE7F1] shrink-0">
                    <ResilientImage
                      src={CATEGORY_IMAGE_MAP[item.category]}
                      alt={item.title}
                      category={item.category}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9D174D]">
                      <span className="font-semibold">{item.operator}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{item.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.cabinOrClass}</span>
                      {isBudgetPick && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#BE185D]">
                            Low-Budget Saver
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-[#3D0824]">{item.title}</h3>
                    {item.category !== 'hotel' ? (
                      <p className="text-sm text-[#7A3B5B] tabular-nums">
                        Departs {item.departureTime} · Arrives {item.arrivalTime} · {item.duration}
                      </p>
                    ) : (
                      <p className="text-sm text-[#7A3B5B]">
                        Location: {item.location} · Rating {item.rating.toFixed(1)} / 5.0
                      </p>
                    )}
                    <p className="text-xs text-[#9D174D] font-medium">
                      Timing tip: {timingTip}
                    </p>
                    <p className="text-xs text-[#7A3B5B]">
                      {item.amenities.join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-[#FCE7F1] shrink-0">
                  <div className="md:text-right">
                    <p className="text-2xl font-semibold text-[#3D0824] tabular-nums">
                      {formatAmountInCurrency(total, currency)}
                    </p>
                    <p className="text-xs text-[#7A3B5B] tabular-nums">
                      {formatConvertedPrice(item.price, currency)} / {item.priceUnit} ·{' '}
                      {item.availableCount} {item.category === 'hotel' ? 'rooms' : 'seats'} left
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={insufficient}
                    onClick={() => {
                      setBookingError('');
                      setSelectedListing(item);
                    }}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      insufficient
                        ? 'bg-[#FCE7F1] text-[#B87A98] cursor-not-allowed'
                        : 'bg-[#DB2777] hover:bg-[#BE185D] text-white'
                    }`}
                  >
                    <span>{insufficient ? 'Insufficient Capacity' : 'Review & Book'}</span>
                    {!insufficient && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Review Modal */}
      {selectedListing && (
        <div
          className="fixed inset-0 z-50 bg-[#3D0824]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-booking-title"
        >
          <div className="bg-white border border-[#F5C6DB] rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#9D174D]">
                Demonstration Reservation Review
              </p>
              <h2
                id="review-booking-title"
                className="font-display text-2xl font-semibold text-[#3D0824]"
              >
                {selectedListing.title}
              </h2>
              <p className="text-sm text-[#7A3B5B]">
                {selectedListing.operator} · <span className="font-mono">{selectedListing.code}</span>
              </p>
            </div>

            <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#7A3B5B]">Category</span>
                <span className="font-medium text-[#3D0824] capitalize">
                  {selectedListing.category}
                </span>
              </div>
              {selectedListing.category === 'hotel' ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Check-in / Check-out</span>
                    <span className="font-medium text-[#3D0824] tabular-nums">
                      {checkIn} to {checkOut} ({calculateNights()} nights)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Guests & Rooms</span>
                    <span className="font-medium text-[#3D0824] tabular-nums">
                      {guests} guest(s) · {Math.ceil(guests / 2)} room(s)
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Travel Date</span>
                    <span className="font-medium text-[#3D0824] tabular-nums">
                      {travelDate}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Passengers</span>
                    <span className="font-medium text-[#3D0824] tabular-nums">
                      {guests}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between pt-2 border-t border-[#F5C6DB] text-base font-semibold text-[#3D0824]">
                <span>Total Demonstration Fare ({currency})</span>
                <span className="tabular-nums">
                  {formatAmountInCurrency(
                    computeEstimatedTotalInCurrency(selectedListing),
                    currency
                  )}
                </span>
              </div>
            </div>

            {!user && (
              <div className="bg-[#FCE7F1] border border-[#F5C6DB] rounded-xl p-3.5 text-xs text-[#7A3B5B]">
                You will be asked to sign in or register so this booking is stored securely
                under your traveler account.
              </div>
            )}

            {bookingError && (
              <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-3 text-xs text-[#831843]">
                {bookingError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                className="px-4 py-2.5 rounded-lg border border-[#F5C6DB] text-sm font-medium text-[#3D0824] hover:bg-[#FCE7F1] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={bookingSubmitting}
                onClick={handleConfirmBooking}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {user
                    ? bookingSubmitting
                      ? 'Confirming...'
                      : 'Confirm Booking'
                    : 'Sign In to Book'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
