import { useEffect, useState } from 'react';
import { AdminView } from './components/AdminView.tsx';
import { AuthView } from './components/AuthView.tsx';
import { AwsMentorView } from './components/AwsMentorView.tsx';
import { BookingsView } from './components/BookingsView.tsx';
import { CurrencySelector } from './components/CurrencySelector.tsx';
import { Header, type AppView } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { MeetPeopleView } from './components/MeetPeopleView.tsx';
import { NotificationsView } from './components/NotificationsView.tsx';
import { RoseAiAssistant } from './components/RoseAiAssistant.tsx';
import { SearchView } from './components/SearchView.tsx';
import { WorldExplorerView } from './components/WorldExplorerView.tsx';
import { fetchMe, logoutUser } from './lib/api.ts';
import { isSupportedCurrency } from './lib/currency.ts';
import type {
  BookingRecord,
  CurrencyCode,
  SearchQuery,
  SnsNotification,
  UserPublic,
} from './types/travel.ts';

function pathToView(pathname: string): AppView {
  switch (pathname) {
    case '/search':
      return 'search';
    case '/hotels':
      return 'hotels';
    case '/explore':
      return 'explore';
    case '/meet':
      return 'meet';
    case '/bookings':
      return 'bookings';
    case '/alerts':
      return 'notifications';
    case '/admin':
      return 'admin';
    case '/signin':
      return 'auth';
    case '/architecture':
      return 'aws-mentor';
    default:
      return 'home';
  }
}

function viewToPath(view: AppView): string {
  switch (view) {
    case 'search':
      return '/search';
    case 'hotels':
      return '/hotels';
    case 'explore':
      return '/explore';
    case 'meet':
      return '/meet';
    case 'bookings':
    case 'booking-details':
    case 'booking-confirmation':
    case 'cancellation-confirmation':
      return '/bookings';
    case 'notifications':
      return '/alerts';
    case 'admin':
      return '/admin';
    case 'auth':
      return '/signin';
    case 'aws-mentor':
      return '/architecture';
    default:
      return '/';
  }
}

export default function App() {
  const [currentView, setCurrentView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? pathToView(window.location.pathname) : 'home'
  );
  const [user, setUser] = useState<UserPublic | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem('travelgo_rose_currency');
      return isSupportedCurrency(saved) ? saved : 'INR';
    } catch {
      return 'INR';
    }
  });

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    try {
      localStorage.setItem('travelgo_rose_currency', nextCurrency);
    } catch {
      // Ignore storage quota errors
    }
  };

  const [searchQuery, setSearchQuery] = useState<SearchQuery>(() => {
    const initialView =
      typeof window !== 'undefined' ? pathToView(window.location.pathname) : 'home';
    return {
      category: initialView === 'hotels' ? 'hotel' : 'flight',
      date: '2027-02-14',
      checkIn: '2027-02-14',
      checkOut: '2027-02-17',
      guests: 1,
    };
  });

  const [activeBooking, setActiveBooking] = useState<BookingRecord | null>(null);
  const [activeNotification, setActiveNotification] =
    useState<SnsNotification | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    fetchMe()
      .then(({ user: u }) => setUser(u))
      .catch(() => setUser(null))
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const nextView = pathToView(window.location.pathname);
      if (nextView === 'hotels') {
        setSearchQuery((prev) => ({ ...prev, category: 'hotel' }));
      }
      setCurrentView(nextView);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (view: AppView) => {
    if (view === 'hotels') {
      setSearchQuery((prev) => ({ ...prev, category: 'hotel' }));
    } else if (view === 'search' && searchQuery.category === 'hotel') {
      setSearchQuery((prev) => ({ ...prev, category: 'flight' }));
    }

    const targetPath = viewToPath(view);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchSearch = (query: SearchQuery) => {
    setSearchQuery(query);
    const targetView: AppView = query.category === 'hotel' ? 'hotels' : 'search';
    const targetPath = viewToPath(targetView);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setCurrentView(targetView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    await logoutUser().catch(() => {});
    setUser(null);
    setActiveBooking(null);
    setActiveNotification(null);
    if (
      currentView === 'bookings' ||
      currentView === 'booking-details' ||
      currentView === 'booking-confirmation' ||
      currentView === 'cancellation-confirmation' ||
      currentView === 'notifications'
    ) {
      navigate('home');
    }
  };

  const isSearchView = currentView === 'search' || currentView === 'hotels';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF7FA] text-[#3D0824]">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Header
        currentView={currentView}
        user={user}
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {!authReady ? (
          <div className="max-w-7xl mx-auto px-6 py-16">
            <div className="h-64 rounded-2xl bg-white border border-[#F5C6DB] animate-pulse" />
          </div>
        ) : (
          <>
            {currentView === 'home' && (
              <HomeView
                currency={currency}
                onCurrencyChange={handleCurrencyChange}
                onLaunchSearch={handleLaunchSearch}
                onOpenExplorer={() => navigate('explore')}
              />
            )}

            {currentView === 'explore' && (
              <WorldExplorerView
                user={user}
                currency={currency}
                onRequireAuth={() => navigate('auth')}
                onSearchDestination={handleLaunchSearch}
              />
            )}

            {currentView === 'meet' && (
              <MeetPeopleView
                user={user}
                onRequireAuth={() => navigate('auth')}
                onOpenWorldMap={() => navigate('explore')}
              />
            )}

            {isSearchView && (
              <SearchView
                initialQuery={searchQuery}
                currency={currency}
                onCurrencyChange={handleCurrencyChange}
                user={user}
                onRequireAuth={() => navigate('auth')}
                onBookingConfirmed={(booking, notification) => {
                  setActiveBooking(booking);
                  setActiveNotification(notification);
                  navigate('booking-confirmation');
                }}
              />
            )}

            {currentView === 'bookings' && (
              <BookingsView
                user={user}
                mode="list"
                activeBooking={activeBooking}
                activeNotification={activeNotification}
                onRequireAuth={() => navigate('auth')}
                onSelectBooking={(booking) => {
                  setActiveBooking(booking);
                  navigate('booking-details');
                }}
                onBackToList={() => navigate('bookings')}
                onSearchMore={() => navigate('search')}
                onOpenNotifications={() => navigate('notifications')}
                onCancelled={(booking, notification) => {
                  setActiveBooking(booking);
                  setActiveNotification(notification);
                  navigate('cancellation-confirmation');
                }}
              />
            )}

            {currentView === 'booking-details' && (
              <BookingsView
                user={user}
                mode="details"
                activeBooking={activeBooking}
                activeNotification={activeNotification}
                onRequireAuth={() => navigate('auth')}
                onSelectBooking={(booking) => setActiveBooking(booking)}
                onBackToList={() => navigate('bookings')}
                onSearchMore={() => navigate('search')}
                onOpenNotifications={() => navigate('notifications')}
                onCancelled={(booking, notification) => {
                  setActiveBooking(booking);
                  setActiveNotification(notification);
                  navigate('cancellation-confirmation');
                }}
              />
            )}

            {currentView === 'booking-confirmation' && (
              <BookingsView
                user={user}
                mode="confirmed"
                activeBooking={activeBooking}
                activeNotification={activeNotification}
                onRequireAuth={() => navigate('auth')}
                onSelectBooking={(booking) => setActiveBooking(booking)}
                onBackToList={() => navigate('bookings')}
                onSearchMore={() => navigate('search')}
                onOpenNotifications={() => navigate('notifications')}
                onCancelled={(booking, notification) => {
                  setActiveBooking(booking);
                  setActiveNotification(notification);
                  navigate('cancellation-confirmation');
                }}
              />
            )}

            {currentView === 'cancellation-confirmation' && (
              <BookingsView
                user={user}
                mode="cancelled"
                activeBooking={activeBooking}
                activeNotification={activeNotification}
                onRequireAuth={() => navigate('auth')}
                onSelectBooking={(booking) => setActiveBooking(booking)}
                onBackToList={() => navigate('bookings')}
                onSearchMore={() => navigate('search')}
                onOpenNotifications={() => navigate('notifications')}
                onCancelled={(booking, notification) => {
                  setActiveBooking(booking);
                  setActiveNotification(notification);
                }}
              />
            )}

            {currentView === 'notifications' && (
              <NotificationsView
                user={user}
                onUserUpdated={(updated) => setUser(updated)}
                onRequireAuth={() => navigate('auth')}
              />
            )}

            {currentView === 'admin' && (
              <AdminView
                user={user}
                onAdminAuthenticated={(adminUser) => setUser(adminUser)}
                onGoToSignIn={() => navigate('auth')}
              />
            )}

            {currentView === 'aws-mentor' && <AwsMentorView />}

            {currentView === 'auth' && (
              <AuthView
                onSuccess={(loggedInUser) => {
                  setUser(loggedInUser);
                  navigate(loggedInUser.role === 'admin' ? 'admin' : 'bookings');
                }}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#F5C6DB] bg-[#FCE7F1]/40 mt-16">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs text-[#7A3B5B]">
          <div className="space-y-3">
            <p className="font-display text-lg font-semibold text-[#3D0824]">
              TravelGo Rose
            </p>
            <p className="leading-relaxed max-w-xs">
              Curated demonstration booking website for flights, high-speed rail,
              executive coaches, and boutique hotel stays.
            </p>
            <div className="pt-1">
              <CurrencySelector
                currency={currency}
                onChange={handleCurrencyChange}
              />
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#3D0824]">Explore</p>
            <div className="flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() => navigate('search')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Flights, Trains &amp; Buses
              </button>
              <button
                type="button"
                onClick={() => navigate('hotels')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Boutique Hotels
              </button>
              <button
                type="button"
                onClick={() => navigate('explore')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                World Map, Mates &amp; Outfits
              </button>
              <button
                type="button"
                onClick={() => navigate('meet')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Create Avatar &amp; Meet People
              </button>
              <button
                type="button"
                onClick={() => navigate('bookings')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                My Bookings
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#3D0824]">Account &amp; Info</p>
            <div className="flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() => navigate('notifications')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Email Trip Alerts
              </button>
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Admin Portal &amp; Official Links
              </button>
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Traveler Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate('aws-mentor')}
                className="hover:text-[#3D0824] cursor-pointer"
              >
                Cloud Architecture Guide
              </button>
            </div>
          </div>
        </div>
      </footer>

      <RoseAiAssistant currentView={currentView} currency={currency} />
    </div>
  );
}
