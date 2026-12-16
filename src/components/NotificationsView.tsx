import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { fetchNotifications, toggleSnsSubscription } from '../lib/api.ts';
import type { SnsNotification, UserPublic } from '../types/travel.ts';

interface NotificationsViewProps {
  user: UserPublic | null;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  user,
  onUserUpdated,
  onRequireAuth,
}) => {
  const [topicArn, setTopicArn] = useState('');
  const [subscribed, setSubscribed] = useState(true);
  const [notifications, setNotifications] = useState<SnsNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const loadNotifications = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchNotifications();
      setTopicArn(data.topicArn);
      setSubscribed(data.subscribed);
      setNotifications(data.notifications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user]);

  const handleToggleSubscription = async () => {
    setToggling(true);
    try {
      const next = !subscribed;
      const { user: updated } = await toggleSnsSubscription(next);
      setSubscribed(updated.snsSubscribed);
      onUserUpdated(updated);
      await loadNotifications();
    } finally {
      setToggling(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#3D0824]">
            Sign in to view SNS Notifications
          </h1>
          <p className="text-sm text-[#7A3B5B]">
            Inspect simulated Amazon SNS confirmation and cancellation email alerts
            sent to your subscribed account.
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

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#F5C6DB] pb-6 space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824]">
          Trip Alerts &amp; Email Updates
        </h1>
        <p className="text-sm text-[#7A3B5B]">
          Review booking confirmations and cancellation notices delivered for your account.
        </p>
      </div>

      {/* Subscription Panel */}
      <div className="bg-white border border-[#F5C6DB] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#BE185D]">
            <Bell className="w-4 h-4" />
            <span>Email Notification Preferences</span>
          </div>
          <p className="text-sm font-medium text-[#3D0824]">
            Destination Email: {user.email}
          </p>
          <p className="text-xs text-[#7A3B5B]">
            Alert Channel: <span className="font-mono">{topicArn || 'travelgo-rose-alerts'}</span> · Status:{' '}
            <span className="font-semibold text-[#3D0824]">
              {subscribed ? 'Active' : 'Paused'}
            </span>
          </p>
        </div>
        <button
          type="button"
          disabled={toggling}
          onClick={handleToggleSubscription}
          className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            subscribed
              ? 'bg-[#FCE7F1] hover:bg-[#FBCFE8] text-[#3D0824] border border-[#F5C6DB]'
              : 'bg-[#DB2777] hover:bg-[#BE185D] text-white'
          }`}
        >
          {toggling
            ? 'Updating...'
            : subscribed
              ? 'Pause Email Alerts'
              : 'Confirm Email Subscription'}
        </button>
      </div>

      {/* Security Reminder */}
      <div className="bg-[#FCE7F1]/70 border border-[#F5C6DB] rounded-xl p-4 flex items-start gap-3 text-xs text-[#7A3B5B]">
        <ShieldCheck className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
        <span>
          Security rule enforced: SNS messages include only non-sensitive booking IDs,
          travel categories, and statuses — never passwords, tokens, or payment details.
        </span>
      </div>

      {/* Messages */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white border border-[#F5C6DB] animate-pulse"
            />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white border border-[#F5C6DB] rounded-2xl p-10 text-center space-y-2">
          <p className="font-semibold text-[#3D0824]">No SNS emails sent yet</p>
          <p className="text-sm text-[#7A3B5B]">
            Confirm or cancel a travel booking to see real-time SNS notifications appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {notifications.map((note) => (
            <div
              key={note.id}
              className="bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[#BE185D]">
                  <Mail className="w-4 h-4" />
                  <span>{note.eventType.replace('_', ' ')}</span>
                </div>
                <span className="font-mono text-[#7A3B5B] tabular-nums">
                  {new Date(note.sentAt).toLocaleString()}
                </span>
              </div>
              <h2 className="font-sans text-base font-semibold text-[#3D0824]">
                {note.subject}
              </h2>
              <p className="text-sm text-[#7A3B5B] leading-relaxed">{note.message}</p>
              <div className="pt-2 border-t border-[#FCE7F1] flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A3B5B]">
                <span>Delivered to {note.recipientMasked}</span>
                <span className="inline-flex items-center gap-1 text-[#BE185D] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Delivered via SNS Topic</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
