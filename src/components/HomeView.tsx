import React, { useState } from 'react';
import { ArrowRight, Clock, Compass, Search, Wallet } from 'lucide-react';
import { formatConvertedPrice } from '../lib/currency.ts';
import type { CurrencyCode, SearchQuery, TravelCategory } from '../types/travel.ts';
import { CurrencySelector } from './CurrencySelector.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface HomeViewProps {
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onLaunchSearch: (initialQuery: SearchQuery) => void;
  onOpenExplorer: () => void;
}

const CATEGORY_CARDS: {
  category: TravelCategory;
  title: string;
  subtitle: string;
  sampleRoutes: string;
  image: string;
  imageAlt: string;
}[] = [
  {
    category: 'flight',
    title: 'Flights',
    subtitle: 'Nonstop & international cabins',
    sampleRoutes: 'New York · Paris · Tokyo · Hyderabad',
    image: '/src/assets/images/category_flights_rose_1797409967003.jpg',
    imageAlt: 'Commercial jetliner wing above clouds in rose-pink twilight',
  },
  {
    category: 'train',
    title: 'Trains',
    subtitle: 'City-center high-speed rail',
    sampleRoutes: 'London · Paris · Tokyo · Kyoto',
    image: '/src/assets/images/category_trains_rose_1797409968447.jpg',
    imageAlt: 'High-speed passenger train passing blooming pink cherry blossoms',
  },
  {
    category: 'bus',
    title: 'Buses',
    subtitle: 'Executive regional & coastal coaches',
    sampleRoutes: 'New York · Washington · San Francisco',
    image: '/src/assets/images/category_buses_rose_1797409968578.jpg',
    imageAlt: 'Executive touring coach along a coastal boulevard at rose dusk',
  },
  {
    category: 'hotel',
    title: 'Hotels',
    subtitle: 'Curated boutique & city stays',
    sampleRoutes: 'Paris · Kyoto · New York · London',
    image: '/src/assets/images/category_hotels_rose_1797409966994.jpg',
    imageAlt: 'Minimalist boutique hotel suite with blush linen and sunset light',
  },
];

const FEATURED_DESTINATIONS: {
  title: string;
  routeLabel: string;
  meta: string;
  baseUsdPrice: number;
  unitLabel?: string;
  query: SearchQuery;
}[] = [
  {
    title: 'Delhi to Mumbai',
    routeLabel: 'Indigo Rose Nonstop',
    meta: 'Flights · 2h 15m Domestic Express',
    baseUsdPrice: 68,
    query: {
      category: 'flight',
      origin: 'Delhi',
      destination: 'Mumbai',
      date: '2027-02-14',
      guests: 1,
    },
  },
  {
    title: 'Paris & London',
    routeLabel: 'EuroRose High-Speed Rail',
    meta: 'Trains · 2h 16m City Center to City Center',
    baseUsdPrice: 145,
    query: {
      category: 'train',
      origin: 'London',
      destination: 'Paris',
      date: '2027-02-14',
      guests: 1,
    },
  },
  {
    title: 'Hyderabad to Bengaluru',
    routeLabel: 'Deccan Velvet Sleeper Coach',
    meta: 'Buses · Overnight AC Multi-Axle',
    baseUsdPrice: 22,
    query: {
      category: 'bus',
      origin: 'Hyderabad',
      destination: 'Bangalore',
      date: '2027-02-14',
      guests: 1,
    },
  },
  {
    title: 'Hawa Mahal Pink Haveli',
    routeLabel: 'Jaipur Heritage Suites',
    meta: 'Hotels · Pink City View & Breakfast',
    baseUsdPrice: 95,
    unitLabel: ' / night',
    query: {
      category: 'hotel',
      location: 'Jaipur',
      checkIn: '2027-02-14',
      checkOut: '2027-02-17',
      guests: 2,
    },
  },
];

const LOW_BUDGET_ESCAPES: {
  title: string;
  routeLabel: string;
  bestTimeNote: string;
  baseUsdPrice: number;
  unitLabel?: string;
  query: SearchQuery;
}[] = [
  {
    title: 'Bengaluru to Mysuru',
    routeLabel: 'Kaveri Pink Budget Coach',
    bestTimeNote: 'Best time: 06:00 AM Express · Oct–Mar · Tue–Thu',
    baseUsdPrice: 7,
    query: {
      category: 'bus',
      origin: 'Bangalore',
      destination: 'Mysuru',
      date: '2027-02-16',
      guests: 1,
      budgetOnly: true,
    },
  },
  {
    title: 'Jaipur to Agra (Taj Gate)',
    routeLabel: 'Overnight Sleeper Bus (Saves 1 Hotel Night)',
    bestTimeNote: 'Best time: 22:45 Overnight · Arrive for 06:00 AM sunrise',
    baseUsdPrice: 9,
    query: {
      category: 'bus',
      origin: 'Jaipur',
      destination: 'Agra',
      date: '2027-02-16',
      guests: 1,
      budgetOnly: true,
    },
  },
  {
    title: 'Delhi to Varanasi',
    routeLabel: 'Ganga Rose 3E Overnight Sleeper Rail',
    bestTimeNote: 'Best time: 21:15 Overnight · Nov–Feb cool weather',
    baseUsdPrice: 12,
    query: {
      category: 'train',
      origin: 'Delhi',
      destination: 'Varanasi',
      date: '2027-02-16',
      guests: 1,
      budgetOnly: true,
    },
  },
  {
    title: 'Pink City Backpacker Hostel',
    routeLabel: 'Jaipur Budget Pod & Free Breakfast',
    bestTimeNote: 'Best time: Sun–Thu check-in · Apr & Jul–Sep lowest rates',
    baseUsdPrice: 16,
    unitLabel: ' / night',
    query: {
      category: 'hotel',
      location: 'Jaipur',
      checkIn: '2027-02-16',
      checkOut: '2027-02-18',
      guests: 1,
      budgetOnly: true,
    },
  },
];

const TRAVELER_PROMISES = [
  {
    index: '01',
    title: 'Instant Booking References',
    detail:
      'Every flight, train, bus, and hotel reservation generates an immediate TRV confirmation number and itemized fare breakdown.',
  },
  {
    index: '02',
    title: 'Search Any City Pair',
    detail:
      'Enter any origin and destination city or hotel city worldwide to inspect simulated schedules, cabins, and live capacity.',
  },
  {
    index: '03',
    title: 'One-Click Cancellations',
    detail:
      'Plans change. Cancel confirmed reservations directly from My Bookings with duplicate-cancellation safeguards and seat release.',
  },
  {
    index: '04',
    title: 'Private Trip Alerts',
    detail:
      'Receive immediate booking confirmation and cancellation alerts in your Trip Alerts inbox without exposing personal details.',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  currency,
  onCurrencyChange,
  onLaunchSearch,
  onOpenExplorer,
}) => {
  const [quickCategory, setQuickCategory] = useState<TravelCategory>('flight');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [location, setLocation] = useState('');
  const [travelDate, setTravelDate] = useState('2027-02-14');
  const [checkIn, setCheckIn] = useState('2027-02-14');
  const [checkOut, setCheckOut] = useState('2027-02-17');
  const [guests, setGuests] = useState(1);
  const [budgetOnly, setBudgetOnly] = useState(false);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickCategory === 'hotel') {
      onLaunchSearch({
        category: 'hotel',
        location,
        checkIn,
        checkOut,
        guests,
        budgetOnly,
      });
    } else {
      onLaunchSearch({
        category: quickCategory,
        origin,
        destination,
        date: travelDate,
        guests,
        budgetOnly,
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-16">
      {/* Hero 2-Column Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-[#F5C6DB] rounded-2xl p-8 lg:p-10 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#9D174D]">
              Flights · High-Speed Rail · Executive Coaches · Boutique Stays
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-[#3D0824] text-balance">
              Plan every leg of your journey in one place.
            </h1>
            <p className="text-base leading-relaxed text-[#7A3B5B] max-w-[56ch]">
              Search any city route across flights, trains, buses, and hotels, reserve
              with instant booking references, and manage trips from your personal
              dashboard. Simulated demonstration inventory.
            </p>
          </div>

          {/* Integrated Quick Search Form */}
          <form
            onSubmit={handleQuickSubmit}
            className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center gap-1.5 bg-[#FCE7F1] p-1 rounded-lg">
              {(['flight', 'train', 'bus', 'hotel'] as TravelCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setQuickCategory(cat)}
                  className={`flex-1 min-w-[76px] py-2 px-3 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    quickCategory === cat
                      ? 'bg-[#DB2777] text-white'
                      : 'text-[#7A3B5B] hover:text-[#3D0824]'
                  }`}
                >
                  {cat === 'bus' ? 'Buses' : `${cat}s`}
                </button>
              ))}
            </div>

            {quickCategory === 'hotel' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Destination City
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Enter any city (e.g. Paris, Kyoto, Hyderabad)"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Check-in
                  </label>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Check-out
                  </label>
                  <input
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    From City
                  </label>
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="e.g. London, New York, Delhi"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    To City
                  </label>
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g. Paris, Kyoto, Bangalore"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Departure Date
                  </label>
                  <input
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Travelers
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <CurrencySelector
                  currency={currency}
                  onChange={onCurrencyChange}
                  compact
                />
                <button
                  type="button"
                  onClick={() => setBudgetOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    budgetOnly
                      ? 'bg-[#DB2777] text-white'
                      : 'bg-white border border-[#F5C6DB] text-[#7A3B5B] hover:border-[#DB2777]'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{budgetOnly ? 'Low-Budget Only' : 'Low-Budget Mode'}</span>
                </button>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Search Trips</span>
              </button>
            </div>
          </form>
        </div>

        {/* Hero Visual */}
        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#F5C6DB] min-h-[340px]">
          <ResilientImage
            src="/src/assets/images/hero_pink_travel_1797409967752.jpg"
            alt="Luxury travel lounge overlooking runway at rose-gold sunset"
            category="flight"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#3D0824]/80 via-[#3D0824]/20 to-transparent flex flex-col justify-end p-8">
            <p className="text-xs font-medium text-[#FBCFE8] mb-1">
              TravelGo Rose · Curated Journeys
            </p>
            <p className="font-display text-2xl font-semibold text-white max-w-md text-balance">
              Seamless bookings across air, rail, road, and boutique hospitality.
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column Travel Categories Strip */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F5C6DB] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3D0824]">
              Explore by Mode of Travel
            </h2>
            <p className="text-sm text-[#7A3B5B] mt-1">
              Choose a category to browse schedules, cabin classes, and available seats or rooms.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onLaunchSearch({ category: 'flight', date: travelDate, guests: 1 })}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#BE185D] hover:text-[#3D0824] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse All Routes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATEGORY_CARDS.map((card) => (
            <button
              key={card.category}
              type="button"
              onClick={() =>
                onLaunchSearch({
                  category: card.category,
                  date: travelDate,
                  checkIn,
                  checkOut,
                  guests: 1,
                })
              }
              className="group text-left bg-white border border-[#F5C6DB] hover:border-[#DB2777] rounded-2xl overflow-hidden transition-colors flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#FCE7F1]">
                <ResilientImage
                  src={card.image}
                  alt={card.imageAlt}
                  category={card.category}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <h3 className="text-lg font-semibold text-[#3D0824] group-hover:text-[#BE185D] transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#7A3B5B] mt-0.5">{card.subtitle}</p>
                </div>
                <p className="text-xs text-[#9D174D] pt-2 border-t border-[#FCE7F1]">
                  {card.sampleRoutes}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Routes & Stays */}
      <section className="space-y-6">
        <div className="space-y-1 border-b border-[#F5C6DB] pb-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3D0824]">
            Popular Routes &amp; Stays
          </h2>
          <p className="text-sm text-[#7A3B5B]">
            Select any curated itinerary below to view live demonstration fares and availability.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_DESTINATIONS.map((dest) => (
            <button
              key={dest.title}
              type="button"
              onClick={() => onLaunchSearch(dest.query)}
              className="text-left bg-white border border-[#F5C6DB] hover:border-[#DB2777] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-[#9D174D] font-medium">{dest.meta}</p>
                <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                  {dest.title}
                </h3>
                <p className="text-sm text-[#7A3B5B]">{dest.routeLabel}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#FCE7F1] text-sm font-semibold text-[#BE185D]">
                <span className="tabular-nums">
                  From {formatConvertedPrice(dest.baseUsdPrice, currency)}
                  {dest.unitLabel || ''}
                </span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Low-Budget Travels & Best Time Picks */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F5C6DB] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3D0824]">
              Low-Budget Travels &amp; Best Time Picks
            </h2>
            <p className="text-sm text-[#7A3B5B] mt-1">
              Pocket-friendly overnight buses, sleeper trains, and hostels paired with the best time windows to travel.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchSearch({
                category: 'bus',
                date: travelDate,
                guests: 1,
                budgetOnly: true,
              })
            }
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#BE185D] hover:text-[#3D0824] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            <span>Browse All Low-Budget Buses</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {LOW_BUDGET_ESCAPES.map((deal) => (
            <button
              key={deal.title}
              type="button"
              onClick={() => onLaunchSearch(deal.query)}
              className="text-left bg-[#FCE7F1]/55 border border-[#F5C6DB] hover:border-[#DB2777] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
            >
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs text-[#9D174D] font-semibold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{deal.bestTimeNote}</span>
                </p>
                <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                  {deal.title}
                </h3>
                <p className="text-sm text-[#7A3B5B]">{deal.routeLabel}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#F5C6DB] text-sm font-semibold text-[#BE185D]">
                <span className="tabular-nums">
                  From {formatConvertedPrice(deal.baseUsdPrice, currency)}
                  {deal.unitLabel || ''}
                </span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* World Map, Travel Mates & Outfit Selector Feature */}
      <section className="bg-white border border-[#F5C6DB] rounded-2xl p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#9D174D]">
            Interactive Google Map · Global Clocks · Travel Companion Board
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3D0824] text-balance">
            Pin any destination on Earth for local time, Travel Mates &amp; outfits.
          </h2>
          <p className="text-sm text-[#7A3B5B]">
            Open the World Explorer map to check live clocks worldwide, connect with
            companions heading your way, and build a weather-ready outfit capsule.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenExplorer}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          <span>Open World Map &amp; Outfit Selector</span>
        </button>
      </section>

      {/* Traveler Guarantees */}
      <section className="bg-[#FCE7F1]/70 border border-[#F5C6DB] rounded-2xl p-8 lg:p-10 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#9D174D]">
            Designed for Effortless Booking
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3D0824] text-balance">
            Everything you need from search to boarding.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {TRAVELER_PROMISES.map((item) => (
            <div
              key={item.index}
              className="bg-white border border-[#F5C6DB] rounded-xl p-6 space-y-2.5"
            >
              <p className="font-mono text-xs text-[#9D174D]">{item.index}.</p>
              <h3 className="text-base font-semibold text-[#3D0824]">{item.title}</h3>
              <p className="text-sm text-[#7A3B5B] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
