import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { UserPublic } from '../types/travel.ts';

export type AppView =
  | 'home'
  | 'search'
  | 'hotels'
  | 'explore'
  | 'meet'
  | 'bookings'
  | 'booking-details'
  | 'booking-confirmation'
  | 'cancellation-confirmation'
  | 'notifications'
  | 'admin'
  | 'aws-mentor'
  | 'auth';

interface HeaderProps {
  currentView: AppView;
  user: UserPublic | null;
  onNavigate: (view: AppView) => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { view: AppView; label: string }[] = [
  { view: 'home', label: 'Home' },
  { view: 'search', label: 'Trips & Buses' },
  { view: 'hotels', label: 'Hotels' },
  { view: 'explore', label: 'World Map' },
  { view: 'meet', label: 'Meet People' },
  { view: 'bookings', label: 'My Bookings' },
  { view: 'admin', label: 'Admin' },
];

export const Header: React.FC<HeaderProps> = ({
  currentView,
  user,
  onNavigate,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isNavActive = (view: AppView) => {
    if (view === 'bookings') {
      return (
        currentView === 'bookings' ||
        currentView === 'booking-details' ||
        currentView === 'booking-confirmation' ||
        currentView === 'cancellation-confirmation'
      );
    }
    return currentView === view;
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFF7FA]/95 backdrop-blur-sm border-b border-[#F5C6DB]">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-xl font-semibold tracking-tight text-[#3D0824] hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          TravelGo Rose
        </button>

        {/* Zone 2: Concise single-line travel links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.view);
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                  active
                    ? 'text-[#BE185D] border-[#DB2777]'
                    : 'text-[#7A3B5B] border-transparent hover:text-[#3D0824] hover:border-[#F5C6DB]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-semibold text-[#3D0824] bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out ({user.name.split(' ')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="hidden lg:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#DB2777] hover:bg-[#BE185D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#F5C6DB] text-[#3D0824] bg-white hover:bg-[#FCE7F1] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#F5C6DB] bg-[#FFF7FA] px-6 py-4 space-y-2">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.view);
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => {
                  onNavigate(item.view);
                  setMobileOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FCE7F1] text-[#BE185D]'
                    : 'text-[#3D0824] hover:bg-[#FCE7F1]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-[#F5C6DB]">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-[#3D0824] bg-[#FCE7F1] border border-[#F5C6DB] cursor-pointer"
              >
                Sign Out ({user.name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onNavigate('auth');
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-[#DB2777] hover:bg-[#BE185D] cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
