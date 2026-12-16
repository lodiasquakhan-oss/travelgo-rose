import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Mail,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { cancelBooking, fetchBookingById, fetchBookings } from '../lib/api.ts';
import { formatAmountInCurrency } from '../lib/currency.ts';
import type { BookingRecord, SnsNotification, UserPublic } from '../types/travel.ts';

interface BookingsViewProps {
  user: UserPublic | null;
  mode: 'list' | 'details' | 'confirmed' | 'cancelled';
  activeBooking: BookingRecord | null;
  activeNotification: SnsNotification | null;
  onRequireAuth: () => void;
  onSelectBooking: (booking: BookingRecord) => void;
  onBackToList: () => void;
  onSearchMore: () => void;
  onOpenNotifications: () => void;
  onCancelled: (booking: BookingRecord, notification: SnsNotification | null) => void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({
  user,
  mode,
  activeBooking,
  activeNotification,
  onRequireAuth,
  onSelectBooking,
  onBackToList,
  onSearchMore,
  onOpenNotifications,
  onCancelled,
}) => {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONFIRMED' | 'CANCELLED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('Change of travel plans');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const loadBookings = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const { bookings: list } = await fetchBookings();
      setBookings(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && mode === 'list') {
      loadBookings();
    }
  }, [user, mode]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          b.bookingId.toLowerCase().includes(q) ||
          b.title.toLowerCase().includes(q) ||
          b.operator.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, statusFilter, searchTerm]);

  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;

  const handleOpenDetails = async (bookingId: string) => {
    try {
      const { booking } = await fetchBookingById(bookingId);
      onSelectBooking(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load booking details.');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError('');
    try {
      const { booking, notification } = await cancelBooking(
        cancelTarget.bookingId,
        cancelReason
      );
      setCancelTarget(null);
      setBookings((prev) =>
        prev.map((item) => (item.bookingId === booking.bookingId ? booking : item))
      );
      onCancelled(booking, notification);
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : 'Failed to cancel booking.'
      );
    } finally {
      setCancelling(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#3D0824]">
            Sign in to view My Bookings
          </h1>
          <p className="text-sm text-[#7A3B5B]">
            Your booking dashboard is protected by session authentication and ownership
            checks so only you can view or cancel your reservations.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign In or Register
          </button>
        </div>
      </div>
    );
  }

  // Booking Confirmation or Cancellation Confirmation Screen
  if ((mode === 'confirmed' || mode === 'cancelled') && activeBooking) {
    const isCancelledView = mode === 'cancelled';
    return (
      <div className="max-w-3xl mx-auto px-6 py-12 space-y-6">
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#FCE7F1] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#BE185D]">
                {isCancelledView ? (
                  <XCircle className="w-4 h-4 text-[#6B4C5B]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#BE185D]" />
                )}
                <span>
                  {isCancelledView
                    ? 'Cancellation Recorded Safely'
                    : 'Demonstration Booking Confirmed'}
                </span>
              </div>
              <h1 className="font-display text-3xl font-semibold text-[#3D0824]">
                {isCancelledView
                  ? `Booking ${activeBooking.bookingId} Cancelled`
                  : `Booking ${activeBooking.bookingId} Confirmed`}
              </h1>
              <p className="text-sm text-[#7A3B5B]">
                {activeBooking.title} · {activeBooking.operator}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  activeBooking.status === 'CONFIRMED'
                    ? 'bg-[#FCE7F1] text-[#BE185D]'
                    : 'bg-[#F3E8EE] text-[#6B4C5B]'
                }`}
              >
                {activeBooking.status === 'CONFIRMED' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span>{activeBooking.status}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-medium text-[#7A3B5B]">Reservation Summary</p>
              <p className="font-semibold text-[#3D0824] capitalize">
                {activeBooking.category} · <span className="font-mono">{activeBooking.code}</span>
              </p>
              <p className="text-[#7A3B5B] tabular-nums">
                {activeBooking.category === 'hotel'
                  ? `${activeBooking.checkIn} to ${activeBooking.checkOut} (${activeBooking.nights || 1} nights)`
                  : `Travel Date: ${activeBooking.travelDate}`}
              </p>
              <p className="font-semibold text-[#3D0824] tabular-nums">
                Total:{' '}
                {formatAmountInCurrency(
                  activeBooking.totalPrice,
                  activeBooking.currency || 'USD'
                )}{' '}
                ({activeBooking.guests} traveler
                {activeBooking.guests === 1 ? '' : 's'})
              </p>
            </div>

            <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9D174D]">
                <Database className="w-3.5 h-3.5" />
                <span>Booking Reference &amp; Security</span>
              </div>
              <p className="font-mono text-xs text-[#3D0824]">
                Reference: {activeBooking.bookingId}
              </p>
              <p className="font-mono text-xs text-[#3D0824] tabular-nums">
                Recorded: {new Date(activeBooking.createdAt).toLocaleString()}
              </p>
              <p className="text-xs text-[#7A3B5B]">
                Protected under your signed-in traveler account ({user.email}).
              </p>
            </div>
          </div>

          {activeNotification && (
            <div className="bg-[#FCE7F1]/70 border border-[#F5C6DB] rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#BE185D]">
                  <Mail className="w-4 h-4" />
                  <span>Trip Alert Email Sent</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  className="text-xs font-semibold text-[#3D0824] underline hover:text-[#BE185D] cursor-pointer"
                >
                  View Trip Alerts
                </button>
              </div>
              <p className="text-xs font-medium text-[#3D0824]">
                {activeNotification.subject}
              </p>
              <p className="text-xs text-[#7A3B5B] leading-relaxed">
                {activeNotification.message}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onSearchMore}
              className="px-4 py-2.5 rounded-lg border border-[#F5C6DB] text-sm font-medium text-[#3D0824] hover:bg-[#FCE7F1] transition-colors cursor-pointer"
            >
              Search More Trips
            </button>
            <button
              type="button"
              onClick={onBackToList}
              className="px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Go to My Bookings
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Booking Details View
  if (mode === 'details' && activeBooking) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
        <button
          type="button"
          onClick={onBackToList}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#7A3B5B] hover:text-[#3D0824] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to My Bookings</span>
        </button>

        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#FCE7F1] pb-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-[#9D174D]">
                {activeBooking.bookingId} · Demonstration Record
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#3D0824]">
                {activeBooking.title}
              </h1>
              <p className="text-sm text-[#7A3B5B]">
                {activeBooking.operator} · <span className="font-mono">{activeBooking.code}</span>
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                activeBooking.status === 'CONFIRMED'
                  ? 'bg-[#FCE7F1] text-[#BE185D]'
                  : 'bg-[#F3E8EE] text-[#6B4C5B]'
              }`}
            >
              {activeBooking.status === 'CONFIRMED' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              <span>{activeBooking.status}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-3 bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-5">
              <h2 className="font-sans text-sm font-semibold text-[#3D0824]">
                Itinerary Details
              </h2>
              <div className="flex justify-between">
                <span className="text-[#7A3B5B]">Category</span>
                <span className="font-medium text-[#3D0824] capitalize">
                  {activeBooking.category}
                </span>
              </div>
              {activeBooking.category === 'hotel' ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Location</span>
                    <span className="font-medium text-[#3D0824]">
                      {activeBooking.location}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Stay Dates</span>
                    <span className="font-medium text-[#3D0824] tabular-nums">
                      {activeBooking.checkIn} to {activeBooking.checkOut}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Route</span>
                    <span className="font-medium text-[#3D0824]">
                      {activeBooking.origin} to {activeBooking.destination}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7A3B5B]">Travel Date</span>
                    <span className="font-medium text-[#3D0824] tabular-nums">
                      {activeBooking.travelDate}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-[#7A3B5B]">Travelers / Guests</span>
                <span className="font-medium text-[#3D0824] tabular-nums">
                  {activeBooking.guests}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#F5C6DB] font-semibold text-[#3D0824]">
                <span>Total Fare ({activeBooking.currency || 'USD'})</span>
                <span className="tabular-nums">
                  {formatAmountInCurrency(
                    activeBooking.totalPrice,
                    activeBooking.currency || 'USD'
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-3 bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-5">
              <h2 className="font-sans text-sm font-semibold text-[#3D0824]">
                Reservation Record
              </h2>
              <div className="space-y-1">
                <p className="text-xs text-[#7A3B5B]">Booking Reference</p>
                <p className="font-mono text-xs text-[#3D0824]">
                  {activeBooking.bookingId}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[#7A3B5B]">Traveler Account</p>
                <p className="text-xs text-[#3D0824]">{user.email}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[#7A3B5B]">Booked On</p>
                <p className="font-mono text-xs text-[#3D0824] tabular-nums">
                  {new Date(activeBooking.createdAt).toLocaleString()}
                </p>
              </div>
              {activeBooking.cancelledAt && (
                <div className="space-y-1 pt-2 border-t border-[#F5C6DB]">
                  <p className="text-xs text-[#7A3B5B]">
                    Cancelled at {new Date(activeBooking.cancelledAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-[#3D0824]">
                    Reason: {activeBooking.cancellationReason}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs text-[#7A3B5B]">
              Ownership verified against signed session user {user.email}.
            </p>
            {activeBooking.status === 'CONFIRMED' ? (
              <button
                type="button"
                onClick={() => {
                  setCancelError('');
                  setCancelTarget(activeBooking);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#3D0824] hover:bg-[#5E1138] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Cancel Booking
              </button>
            ) : (
              <span className="text-xs font-medium text-[#7A3B5B]">
                This reservation is already cancelled (duplicate cancellation blocked).
              </span>
            )}
          </div>
        </div>

        {/* Cancel Modal */}
        {cancelTarget && (
          <CancelDialog
            booking={cancelTarget}
            reason={cancelReason}
            onReasonChange={setCancelReason}
            cancelling={cancelling}
            error={cancelError}
            onClose={() => setCancelTarget(null)}
            onConfirm={handleConfirmCancel}
          />
        )}
      </div>
    );
  }

  // My Bookings Dashboard List View
  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F5C6DB] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824]">
            My Bookings
          </h1>
          <p className="text-sm text-[#7A3B5B]">
            Signed in as {user.name} ({user.email}) · Protected Traveler Dashboard
          </p>
        </div>
        <button
          type="button"
          onClick={onSearchMore}
          className="px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Book New Trip
        </button>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-[#F5C6DB] rounded-xl p-5">
          <p className="text-xs font-medium text-[#7A3B5B]">Total Bookings</p>
          <p className="font-display text-3xl font-semibold text-[#3D0824] mt-1 tabular-nums">
            {bookings.length}
          </p>
        </div>
        <div className="bg-white border border-[#F5C6DB] rounded-xl p-5">
          <p className="text-xs font-medium text-[#7A3B5B]">Confirmed Trips</p>
          <p className="font-display text-3xl font-semibold text-[#BE185D] mt-1 tabular-nums">
            {confirmedCount}
          </p>
        </div>
        <div className="bg-white border border-[#F5C6DB] rounded-xl p-5">
          <p className="text-xs font-medium text-[#7A3B5B]">Cancelled Trips</p>
          <p className="font-display text-3xl font-semibold text-[#6B4C5B] mt-1 tabular-nums">
            {cancelledCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#FCE7F1] rounded-xl w-fit">
          {(['ALL', 'CONFIRMED', 'CANCELLED'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === status
                  ? 'bg-[#DB2777] text-white'
                  : 'text-[#7A3B5B] hover:text-[#3D0824]'
              }`}
            >
              {status === 'ALL'
                ? 'All'
                : status === 'CONFIRMED'
                  ? 'Confirmed'
                  : 'Cancelled'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#9D174D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by ID, city, or carrier..."
            className="w-full h-10 pl-10 pr-3.5 rounded-lg bg-white border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
          />
        </div>
      </div>

      {error && (
        <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-4 text-sm text-[#831843]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-white border border-[#F5C6DB] animate-pulse"
            />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-10 text-center space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#3D0824]">
            No bookings match this view
          </h2>
          <p className="text-sm text-[#7A3B5B]">
            Search simulated buses, trains, flights, or hotels to create your next demonstration reservation.
          </p>
          <button
            type="button"
            onClick={onSearchMore}
            className="px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Search Travel
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#F5C6DB] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F5C6DB] bg-[#FFF7FA] text-xs font-semibold text-[#7A3B5B]">
                  <th className="py-3.5 px-5">Booking ID</th>
                  <th className="py-3.5 px-5">Trip / Stay</th>
                  <th className="py-3.5 px-5">Date(s)</th>
                  <th className="py-3.5 px-5 text-right">Amount</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE7F1] text-sm">
                {filteredBookings.map((b) => (
                  <tr key={b.bookingId} className="hover:bg-[#FFF7FA]/70 transition-colors">
                    <td className="py-4 px-5 font-mono text-xs font-semibold text-[#9D174D] whitespace-nowrap">
                      {b.bookingId}
                    </td>
                    <td className="py-4 px-5">
                      <p className="font-semibold text-[#3D0824]">{b.title}</p>
                      <p className="text-xs text-[#7A3B5B] capitalize">
                        {b.category} · {b.operator} · {b.guests} traveler
                        {b.guests === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="py-4 px-5 text-xs text-[#3D0824] tabular-nums whitespace-nowrap">
                      {b.category === 'hotel'
                        ? `${b.checkIn} -> ${b.checkOut}`
                        : b.travelDate}
                    </td>
                    <td className="py-4 px-5 text-right font-semibold text-[#3D0824] tabular-nums whitespace-nowrap">
                      {formatAmountInCurrency(b.totalPrice, b.currency || 'USD')}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold ${
                          b.status === 'CONFIRMED'
                            ? 'bg-[#FCE7F1] text-[#BE185D]'
                            : 'bg-[#F3E8EE] text-[#6B4C5B]'
                        }`}
                      >
                        {b.status === 'CONFIRMED' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{b.status}</span>
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(b.bookingId)}
                          className="px-3 py-1.5 rounded-lg border border-[#F5C6DB] text-xs font-semibold text-[#3D0824] hover:bg-[#FCE7F1] transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        {b.status === 'CONFIRMED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelError('');
                              setCancelTarget(b);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#3D0824] hover:bg-[#5E1138] text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cancelTarget && (
        <CancelDialog
          booking={cancelTarget}
          reason={cancelReason}
          onReasonChange={setCancelReason}
          cancelling={cancelling}
          error={cancelError}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleConfirmCancel}
        />
      )}
    </div>
  );
};

interface CancelDialogProps {
  booking: BookingRecord;
  reason: string;
  onReasonChange: (val: string) => void;
  cancelling: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}

const CancelDialog: React.FC<CancelDialogProps> = ({
  booking,
  reason,
  onReasonChange,
  cancelling,
  error,
  onClose,
  onConfirm,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#3D0824]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-dialog-title"
    >
      <div className="bg-white border border-[#F5C6DB] rounded-2xl max-w-md w-full p-6 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#9D174D]">
            <ShieldAlert className="w-4 h-4" />
            <span>Flexible Cancellation · Instant Email Alert</span>
          </div>
          <h2
            id="cancel-dialog-title"
            className="font-display text-2xl font-semibold text-[#3D0824]"
          >
            Cancel booking {booking.bookingId}?
          </h2>
          <p className="text-sm text-[#7A3B5B]">
            {booking.title} ({booking.operator}). Your status will change from{' '}
            <span className="font-semibold">CONFIRMED</span> to{' '}
            <span className="font-semibold">CANCELLED</span> and release your reserved seats or rooms.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
            Cancellation Reason
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
          />
        </div>

        {error && (
          <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-3 text-xs text-[#831843]">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#F5C6DB] text-sm font-medium text-[#3D0824] hover:bg-[#FCE7F1] transition-colors cursor-pointer"
          >
            Keep Booking
          </button>
          <button
            type="button"
            disabled={cancelling}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-[#3D0824] hover:bg-[#5E1138] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
};
