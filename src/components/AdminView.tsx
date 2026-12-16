import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  adminDeleteTravelMate,
  claimAdminAccount,
  fetchAdminOverview,
  fetchAdminStatus,
  fetchSiteInfo,
} from '../lib/api.ts';
import { formatAmountInCurrency } from '../lib/currency.ts';
import type { AdminOverview, UserPublic } from '../types/travel.ts';

interface AdminViewProps {
  user: UserPublic | null;
  onAdminAuthenticated: (user: UserPublic) => void;
  onGoToSignIn: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  user,
  onAdminAuthenticated,
  onGoToSignIn,
}) => {
  const [siteUrls, setSiteUrls] = useState<{
    officialWebsiteUrl: string;
    sharedWebsiteUrl: string;
    adminEmail: string;
  } | null>(null);
  const [adminStatus, setAdminStatus] = useState<{
    adminEmail: string;
    adminClaimed: boolean;
    hasEnvPasscode: boolean;
  } | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // First-run claim or server passcode form state
  const [claimName, setClaimName] = useState('TravelGo Admin');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [site, status] = await Promise.all([fetchSiteInfo(), fetchAdminStatus()]);
      setSiteUrls(site);
      setAdminStatus(status);

      if (user?.role === 'admin') {
        const data = await fetchAdminOverview();
        setOverview(data);
      } else {
        setOverview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin portal.');
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      window.setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // Ignore clipboard permission denials
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminStatus) return;
    setClaiming(true);
    setError('');
    try {
      const { user: adminUser } = await claimAdminAccount({
        email: adminStatus.adminEmail,
        name: claimName,
        password: claimPassword || undefined,
        passcode: claimPasscode || undefined,
      });
      onAdminAuthenticated(adminUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate admin access.');
    } finally {
      setClaiming(false);
    }
  };

  const handleDeleteMate = async (mateId: string) => {
    try {
      await adminDeleteTravelMate(mateId);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              travelMates: prev.travelMates.filter((m) => m.mateId !== mateId),
              stats: {
                ...prev.stats,
                totalTravelMates: Math.max(0, prev.stats.totalTravelMates - 1),
              },
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete Travel Mate post.');
    }
  };

  const officialBase =
    overview?.officialWebsiteUrl ||
    siteUrls?.officialWebsiteUrl ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const sharedBase =
    overview?.sharedWebsiteUrl || siteUrls?.sharedWebsiteUrl || officialBase;

  const linkItems = [
    {
      key: 'official',
      label: 'Official Website URL',
      url: officialBase,
    },
    {
      key: 'shared',
      label: 'Official Shareable Public Link',
      url: sharedBase,
    },
    {
      key: 'map',
      label: 'World Map, Time & Outfit Explorer',
      url: `${officialBase}/explore`,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#F5C6DB] pb-6 space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[#9D174D]">
          <ShieldCheck className="w-4 h-4" />
          <span>Administrator Portal · Official Website Links</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824]">
          TravelGo Rose Admin Console
        </h1>
        <p className="text-sm text-[#7A3B5B]">
          Designated Administrator:{' '}
          <span className="font-semibold text-[#3D0824]">
            {adminStatus?.adminEmail || 'lodiasquakhan@gmail.com'}
          </span>
        </p>
      </div>

      {/* Official Website Links Panel */}
      <section className="bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#BE185D]" />
          <h2 className="font-display text-xl font-semibold text-[#3D0824]">
            Official Website Links
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {linkItems.map((item) => (
            <div
              key={item.key}
              className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#9D174D]">{item.label}</p>
                <p className="font-mono text-xs text-[#3D0824] break-all">{item.url}</p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy(item.key, item.url)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer"
                >
                  {copiedKey === item.key ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === item.key ? 'Copied' : 'Copy Link'}</span>
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F5C6DB] bg-white text-xs font-semibold text-[#3D0824] hover:bg-[#FCE7F1]"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-4 text-xs text-[#831843]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-56 rounded-2xl bg-white border border-[#F5C6DB] animate-pulse" />
      ) : user?.role !== 'admin' ? (
        <section className="max-w-xl bg-white border border-[#F5C6DB] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-[#9D174D]">
            <KeyRound className="w-4 h-4" />
            <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
              {adminStatus?.hasEnvPasscode
                ? 'Verify Administrator Passcode'
                : !adminStatus?.adminClaimed
                  ? 'First-Run Admin Setup'
                  : 'Administrator Sign In Required'}
            </h2>
          </div>

          {adminStatus && (!adminStatus.adminClaimed || adminStatus.hasEnvPasscode) ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <p className="text-sm text-[#7A3B5B]">
                {adminStatus.hasEnvPasscode
                  ? `Enter the server ADMIN_PASSCODE to elevate ${adminStatus.adminEmail} as site administrator.`
                  : `Claim administrator privileges once for ${adminStatus.adminEmail} by choosing your admin password below.`}
              </p>

              <div>
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                  Administrator Email
                </label>
                <input
                  type="email"
                  disabled
                  value={adminStatus.adminEmail}
                  className="w-full h-10 px-3 rounded-lg bg-[#FCE7F1]/50 border border-[#F5C6DB] text-sm text-[#3D0824]"
                />
              </div>

              {!adminStatus.hasEnvPasscode && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={claimName}
                      onChange={(e) => setClaimName(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                      Choose Admin Password (min 6 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder="Choose a strong admin password"
                      className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824]"
                    />
                  </div>
                </>
              )}

              {adminStatus.hasEnvPasscode && (
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Server Admin Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={claimPasscode}
                    onChange={(e) => setClaimPasscode(e.target.value)}
                    placeholder="Enter ADMIN_PASSCODE"
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={claiming}
                className="px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {claiming ? 'Activating...' : 'Activate Admin Portal'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-[#7A3B5B]">
                Administrator access is claimed for{' '}
                <span className="font-semibold text-[#3D0824]">
                  {adminStatus?.adminEmail}
                </span>
                . Sign in with your administrator email and password to view platform
                bookings, travelers, and moderation controls.
              </p>
              <button
                type="button"
                onClick={onGoToSignIn}
                className="px-5 py-2.5 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold cursor-pointer"
              >
                Sign In as Administrator
              </button>
            </div>
          )}
        </section>
      ) : (
        overview && (
          <>
            {/* KPI Metrics */}
            <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Travelers', value: overview.stats.totalUsers },
                { label: 'Total Bookings', value: overview.stats.totalBookings },
                { label: 'Confirmed', value: overview.stats.confirmedBookings },
                { label: 'Cancelled', value: overview.stats.cancelledBookings },
                { label: 'Travel Mates', value: overview.stats.totalTravelMates },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white border border-[#F5C6DB] rounded-xl p-4 space-y-1"
                >
                  <p className="text-xs text-[#7A3B5B]">{stat.label}</p>
                  <p className="font-display text-2xl font-semibold text-[#3D0824] tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </section>

            {/* All Bookings Table */}
            <section className="bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#3D0824]">
                Platform Bookings ({overview.bookings.length})
              </h2>
              {overview.bookings.length === 0 ? (
                <p className="text-sm text-[#7A3B5B]">No bookings created yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#F5C6DB] text-[#9D174D]">
                        <th className="py-2.5 pr-4">Ref</th>
                        <th className="py-2.5 pr-4">Traveler</th>
                        <th className="py-2.5 pr-4">Service</th>
                        <th className="py-2.5 pr-4">Total</th>
                        <th className="py-2.5 pr-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FCE7F1]">
                      {overview.bookings.map((b) => (
                        <tr key={b.bookingId}>
                          <td className="py-3 pr-4 font-mono text-[#3D0824]">
                            {b.bookingId}
                          </td>
                          <td className="py-3 pr-4 text-[#7A3B5B]">
                            {b.travelerName || 'Traveler'} ({b.travelerEmail || b.userId})
                          </td>
                          <td className="py-3 pr-4 font-medium text-[#3D0824]">
                            {b.title}
                          </td>
                          <td className="py-3 pr-4 tabular-nums font-semibold text-[#3D0824]">
                            {formatAmountInCurrency(b.totalPrice, b.currency)}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-[#BE185D]">
                            {b.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Travel Mates Moderation */}
            <section className="bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#3D0824]">
                Travel Mates Moderation ({overview.travelMates.length})
              </h2>
              {overview.travelMates.length === 0 ? (
                <p className="text-sm text-[#7A3B5B]">No Travel Mate pins posted yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {overview.travelMates.map((mate) => (
                    <div
                      key={mate.mateId}
                      className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <p className="font-semibold text-[#9D174D]">
                          {mate.destination} · {mate.startDate} to {mate.endDate}
                        </p>
                        <p className="font-semibold text-[#3D0824]">
                          {mate.hostName} ({mate.travelStyle})
                        </p>
                        <p className="text-[#7A3B5B]">{mate.bio}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteMate(mate.mateId)}
                        className="p-2 rounded-lg text-[#9D174D] hover:bg-[#FCE7F1] cursor-pointer shrink-0"
                        aria-label="Delete Travel Mate listing"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
};
