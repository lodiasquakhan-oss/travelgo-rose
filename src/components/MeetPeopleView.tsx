import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  MapPin,
  MessageCircle,
  Send,
  Shuffle,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  fetchMeetupConnections,
  fetchRoomMessages,
  fetchSocialProfiles,
  getMemoryAuthToken,
  respondMeetupConnection,
  saveSocialProfile,
  sendMeetupConnection,
} from '../lib/api.ts';
import type {
  AvatarConfig,
  MeetupChatMessage,
  MeetupConnection,
  TravelerAvatarProfile,
  UserPublic,
} from '../types/travel.ts';
import {
  ACCESSORIES,
  AVATAR_MOODS,
  BACKDROPS,
  DEFAULT_AVATAR_CONFIG,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  SKIN_TONES,
  TravelerAvatar,
  randomizeAvatarConfig,
} from './TravelerAvatar.tsx';

interface MeetPeopleViewProps {
  user: UserPublic | null;
  onRequireAuth: () => void;
  onOpenWorldMap: () => void;
}

const TRAVEL_VIBES = [
  'City & Food Explorer',
  'Low-Budget Backpacker',
  'Photography & Heritage',
  'Night Bus & Rail Nomad',
  'Beach & Sunset Chaser',
  'Remote Work & Cafes',
];

const PUBLIC_ROOMS = [
  { id: 'global-lounge', label: 'Global Lounge' },
  { id: 'city:jaipur', label: 'Jaipur Meetups' },
  { id: 'city:goa', label: 'Goa Meetups' },
  { id: 'city:paris', label: 'Paris Meetups' },
  { id: 'city:tokyo', label: 'Tokyo Meetups' },
];

export const MeetPeopleView: React.FC<MeetPeopleViewProps> = ({
  user,
  onRequireAuth,
  onOpenWorldMap,
}) => {
  const [activeTab, setActiveTab] = useState<'people' | 'avatar' | 'chat'>('people');

  // Profiles & connections
  const [profiles, setProfiles] = useState<TravelerAvatarProfile[]>([]);
  const [connections, setConnections] = useState<MeetupConnection[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [searchFilter, setSearchFilter] = useState('');

  // Avatar studio state
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(DEFAULT_AVATAR_CONFIG);
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [homeCity, setHomeCity] = useState('New Delhi');
  const [currentDestination, setCurrentDestination] = useState('Jaipur');
  const [travelVibe, setTravelVibe] = useState(TRAVEL_VIBES[0]);
  const [bio, setBio] = useState('');
  const [lookingToMeet, setLookingToMeet] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  // Meetup invite modal/inline
  const [inviteTarget, setInviteTarget] = useState<TravelerAvatarProfile | null>(null);
  const [inviteMessage, setInviteMessage] = useState(
    'Hey! I am heading the same way — want to grab coffee or explore famous spots together?'
  );
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState('');

  // Real-time WebSocket Chat state
  const [activeRoom, setActiveRoom] = useState('global-lounge');
  const [messages, setMessages] = useState<MeetupChatMessage[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [activeSocketCount, setActiveSocketCount] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState('');
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomRef = useRef(activeRoom);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeRoomRef.current = activeRoom;
  }, [activeRoom]);

  const loadSocialState = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const { profiles: list, myProfile } = await fetchSocialProfiles();
      setProfiles(list);
      if (myProfile) {
        setAvatarConfig(myProfile.avatarConfig);
        setDisplayName(myProfile.displayName);
        setHomeCity(myProfile.homeCity);
        setCurrentDestination(myProfile.currentDestination);
        setTravelVibe(myProfile.travelVibe);
        setBio(myProfile.bio);
        setLookingToMeet(myProfile.lookingToMeet);
      } else if (user) {
        setDisplayName(user.name);
      }
      if (user) {
        const connRes = await fetchMeetupConnections();
        setConnections(connRes.connections);
      } else {
        setConnections([]);
      }
    } catch {
      // Ignore transient load error
    } finally {
      setLoadingProfiles(false);
    }
  }, [user]);

  useEffect(() => {
    void loadSocialState();
  }, [loadSocialState]);

  // Real WebSocket connection (/ws/meet) with auto-reconnect and idempotent updates
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | undefined;
    let reconnectDelay = 1200;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getMemoryAuthToken();
      const qs = new URLSearchParams({ roomId: activeRoomRef.current });
      if (token) qs.set('token', token);
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/meet?${qs.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        reconnectDelay = 1200;
        const memToken = getMemoryAuthToken();
        if (memToken) {
          ws.send(JSON.stringify({ type: 'auth', token: memToken }));
        }
      };

      ws.onmessage = (event) => {
        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }

        if (payload.type === 'init') {
          if (Array.isArray(payload.onlineUserIds)) {
            setOnlineUserIds(payload.onlineUserIds as string[]);
          }
          if (typeof payload.activeCount === 'number') {
            setActiveSocketCount(payload.activeCount);
          }
          if (Array.isArray(payload.messages) && payload.roomId === activeRoomRef.current) {
            setMessages(payload.messages as MeetupChatMessage[]);
          }
        } else if (payload.type === 'room:history') {
          if (payload.roomId === activeRoomRef.current && Array.isArray(payload.messages)) {
            setMessages(payload.messages as MeetupChatMessage[]);
          }
        } else if (payload.type === 'presence:update') {
          if (Array.isArray(payload.onlineUserIds)) {
            setOnlineUserIds(payload.onlineUserIds as string[]);
          }
          if (typeof payload.activeCount === 'number') {
            setActiveSocketCount(payload.activeCount);
          }
        } else if (payload.type === 'chat:message' && payload.message) {
          const msg = payload.message as MeetupChatMessage;
          if (msg.roomId === activeRoomRef.current) {
            setMessages((prev) =>
              prev.some((existing) => existing.messageId === msg.messageId)
                ? prev
                : [...prev, msg]
            );
          }
        } else if (payload.type === 'profile:updated' && payload.profile) {
          const updated = payload.profile as TravelerAvatarProfile;
          setProfiles((prev) => {
            const idx = prev.findIndex((p) => p.userId === updated.userId);
            if (idx === -1) return [updated, ...prev];
            const next = [...prev];
            next[idx] = updated;
            return next;
          });
        } else if (payload.type === 'connection:updated' && payload.connection) {
          const conn = payload.connection as MeetupConnection;
          setConnections((prev) => {
            const idx = prev.findIndex((c) => c.connectionId === conn.connectionId);
            if (idx === -1) return [conn, ...prev];
            const next = [...prev];
            next[idx] = conn;
            return next;
          });
        } else if (payload.type === 'error' && typeof payload.error === 'string') {
          setChatError(payload.error);
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, reconnectDelay);
          reconnectDelay = Math.min(reconnectDelay * 1.5, 8000);
        }
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [user?.userId]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, activeTab]);

  const switchRoom = async (roomId: string) => {
    setActiveRoom(roomId);
    setChatError('');
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:join', roomId }));
    } else {
      try {
        const res = await fetchRoomMessages(roomId);
        setMessages(res.messages);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to load room messages.');
      }
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSavingProfile(true);
    setProfileError('');
    setProfileNotice('');
    try {
      const { profile } = await saveSocialProfile({
        displayName: displayName.trim() || user.name,
        homeCity,
        currentDestination,
        travelVibe,
        bio,
        avatarConfig,
        lookingToMeet,
      });
      setProfiles((prev) => {
        const filtered = prev.filter((p) => p.userId !== profile.userId);
        return [profile, ...filtered];
      });
      setProfileNotice('Your custom Travel Avatar & profile are live in Meet People!');
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Unable to save your avatar profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!inviteTarget) return;

    setInviteSending(true);
    setInviteFeedback('');
    try {
      const { connection } = await sendMeetupConnection({
        toUserId: inviteTarget.userId,
        message: inviteMessage,
      });
      setConnections((prev) => {
        const filtered = prev.filter((c) => c.connectionId !== connection.connectionId);
        return [connection, ...filtered];
      });
      setInviteTarget(null);
      setInviteFeedback(`Meetup hello sent to ${inviteTarget.displayName}!`);
    } catch (err) {
      setInviteFeedback(
        err instanceof Error ? err.message : 'Unable to send meetup request.'
      );
    } finally {
      setInviteSending(false);
    }
  };

  const handleRespondConnection = async (
    connectionId: string,
    status: 'ACCEPTED' | 'DECLINED'
  ) => {
    try {
      const { connection } = await respondMeetupConnection(connectionId, status);
      setConnections((prev) =>
        prev.map((c) => (c.connectionId === connection.connectionId ? connection : c))
      );
    } catch {
      // Ignore transient respond error
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const text = chatInput.trim();
    if (!text) return;
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setChatError('Reconnecting to live lounge... please try again in a second.');
      return;
    }
    setChatError('');
    wsRef.current.send(
      JSON.stringify({
        type: 'chat:send',
        roomId: activeRoom,
        text,
      })
    );
    setChatInput('');
  };

  const filteredProfiles = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.currentDestination.toLowerCase().includes(q) ||
        p.homeCity.toLowerCase().includes(q) ||
        p.travelVibe.toLowerCase().includes(q)
    );
  }, [profiles, searchFilter]);

  const acceptedDmRooms = useMemo(() => {
    if (!user) return [];
    return connections
      .filter((c) => c.status === 'ACCEPTED')
      .map((c) => {
        const pair = [c.fromUserId, c.toUserId].sort();
        const otherName = c.fromUserId === user.userId ? c.toName : c.fromName;
        return {
          roomId: `dm:${pair[0]}:${pair[1]}`,
          label: `Chat: ${otherName}`,
        };
      });
  }, [connections, user]);

  const pendingIncoming = useMemo(
    () =>
      user
        ? connections.filter(
            (c) => c.toUserId === user.userId && c.status === 'PENDING'
          )
        : [],
    [connections, user]
  );

  const getConnectionWith = (otherUserId: string) =>
    connections.find(
      (c) =>
        (c.fromUserId === otherUserId || c.toUserId === otherUserId) &&
        c.status !== 'DECLINED'
    );

  const openDmWithUser = (otherUserId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const pair = [user.userId, otherUserId].sort();
    setActiveTab('chat');
    void switchRoom(`dm:${pair[0]}:${pair[1]}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#F5C6DB] pb-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#9D174D]">
            Avatar Studio · Traveler Directory · Live Meetup Lounge
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824]">
            Create Your Avatar &amp; Meet Travelers
          </h1>
          <p className="text-sm text-[#7A3B5B] max-w-2xl">
            Design your custom TravelGo Rose avatar, connect with travelers heading to your
            destination, and chat live in destination meetup rooms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenWorldMap}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#F5C6DB] hover:border-[#DB2777] text-xs font-semibold text-[#3D0824] transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#BE185D]" />
            <span>Open World Map</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('avatar')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Customize My Avatar</span>
          </button>
        </div>
      </div>

      {/* Primary Section Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#FCE7F1] p-1.5 rounded-2xl border border-[#F5C6DB]">
        <button
          type="button"
          onClick={() => setActiveTab('people')}
          className={`py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'people'
              ? 'bg-[#DB2777] text-white'
              : 'text-[#7A3B5B] hover:text-[#3D0824]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Meet Travelers ({profiles.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('avatar')}
          className={`py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'avatar'
              ? 'bg-[#DB2777] text-white'
              : 'text-[#7A3B5B] hover:text-[#3D0824]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Create My Avatar</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-[#DB2777] text-white'
              : 'text-[#7A3B5B] hover:text-[#3D0824]'
          }`}
        >
          <MessageCircle className="w-4 h-4" />
          <span>Live Lounge ({activeSocketCount} online)</span>
        </button>
      </div>

      {/* TAB 1: MEET TRAVELERS */}
      {activeTab === 'people' && (
        <div className="space-y-6">
          {/* Incoming Meetup Invites Banner */}
          {pendingIncoming.length > 0 && (
            <div className="bg-[#FCE7F1]/80 border border-[#DB2777] rounded-2xl p-5 space-y-3">
              <p className="text-xs font-semibold text-[#9D174D]">
                Incoming Meetup Requests ({pendingIncoming.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pendingIncoming.map((conn) => (
                  <div
                    key={conn.connectionId}
                    className="bg-white border border-[#F5C6DB] rounded-xl p-4 flex items-start gap-3 justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <TravelerAvatar config={conn.fromAvatar} size="sm" />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#3D0824]">
                          {conn.fromName}
                        </p>
                        <p className="text-xs text-[#7A3B5B]">{conn.message}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void handleRespondConnection(conn.connectionId, 'ACCEPTED')
                        }
                        className="p-2 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white cursor-pointer"
                        aria-label="Accept meetup invite"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleRespondConnection(conn.connectionId, 'DECLINED')
                        }
                        className="p-2 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] text-[#9D174D] cursor-pointer"
                        aria-label="Decline meetup invite"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {inviteFeedback && (
            <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl px-4 py-3 text-xs font-medium text-[#831843]">
              {inviteFeedback}
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-white border border-[#F5C6DB] rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <MapPin className="w-4 h-4 text-[#BE185D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter travelers by name, destination (Jaipur, Paris, Goa), or travel style..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#FFF7FA] border border-[#F5C6DB] text-sm text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('avatar')}
              className="px-4 h-10 rounded-xl bg-[#FCE7F1] hover:bg-[#FBCFE8] border border-[#F5C6DB] text-xs font-semibold text-[#3D0824] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Edit My Avatar Card' : 'Create My Avatar to Join'}
            </button>
          </div>

          {loadingProfiles ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-56 rounded-2xl bg-white border border-[#F5C6DB] animate-pulse"
                />
              ))}
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="bg-white border border-[#F5C6DB] rounded-2xl p-10 text-center space-y-3">
              <Users className="w-7 h-7 text-[#BE185D] mx-auto" />
              <h3 className="text-lg font-semibold text-[#3D0824]">
                No matching traveler avatars found
              </h3>
              <p className="text-sm text-[#7A3B5B]">
                Be the first to create a custom avatar card for this destination and invite companions.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('avatar')}
                className="px-5 py-2.5 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer"
              >
                Create My Avatar
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProfiles.map((profile) => {
                const isSelf = user?.userId === profile.userId;
                const isOnline = onlineUserIds.includes(profile.userId);
                const conn = !isSelf ? getConnectionWith(profile.userId) : undefined;

                return (
                  <div
                    key={profile.userId}
                    className="bg-white border border-[#F5C6DB] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3.5">
                        <TravelerAvatar config={profile.avatarConfig} size="md" />
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-base font-semibold text-[#3D0824] truncate">
                              {profile.displayName}
                            </h3>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                isOnline ? 'text-[#BE185D]' : 'text-[#7A3B5B]'
                              }`}
                            >
                              {isOnline ? 'Online now' : 'Traveler'}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#9D174D]">
                            Heading to {profile.currentDestination}
                          </p>
                          <p className="text-[11px] text-[#7A3B5B]">
                            From {profile.homeCity} · {profile.travelVibe}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-[#3D0824] leading-relaxed bg-[#FFF7FA] border border-[#FCE7F1] rounded-xl p-3">
                        {profile.bio}
                      </p>
                      <p className="text-[11px] text-[#9D174D] font-medium">
                        Mood: {profile.avatarConfig.mood}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#FCE7F1] flex items-center justify-between gap-2">
                      {isSelf ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('avatar')}
                          className="w-full py-2 px-3 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] text-[#3D0824] text-xs font-semibold cursor-pointer"
                        >
                          Customize Your Avatar
                        </button>
                      ) : conn?.status === 'ACCEPTED' ? (
                        <button
                          type="button"
                          onClick={() => openDmWithUser(profile.userId)}
                          className="w-full py-2 px-3 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Message Directly</span>
                        </button>
                      ) : conn?.status === 'PENDING' ? (
                        <span className="w-full text-center py-2 px-3 rounded-lg bg-[#FCE7F1] text-[#9D174D] text-xs font-semibold">
                          {conn.fromUserId === user?.userId
                            ? 'Meetup Hello Sent'
                            : 'Waiting for Your Reply'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) {
                              onRequireAuth();
                              return;
                            }
                            setInviteTarget(profile);
                          }}
                          className="w-full py-2 px-3 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Say Hi &amp; Meet Up</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREATE MY AVATAR */}
      {activeTab === 'avatar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Preview Card */}
          <div className="lg:col-span-5 bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
                  Avatar Preview
                </h2>
                <p className="text-xs text-[#7A3B5B]">
                  Updates live as you customize look &amp; outfit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAvatarConfig(randomizeAvatarConfig())}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FCE7F1] hover:bg-[#FBCFE8] text-xs font-semibold text-[#9D174D] cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Surprise Look</span>
              </button>
            </div>

            <div className="bg-[#FFF7FA] border border-[#F5C6DB] rounded-2xl p-6 flex flex-col items-center text-center space-y-3">
              <TravelerAvatar config={avatarConfig} size="xl" />
              <div className="space-y-1">
                <p className="font-display text-xl font-semibold text-[#3D0824]">
                  {displayName.trim() || user?.name || 'Your Traveler Name'}
                </p>
                <p className="text-xs font-medium text-[#9D174D]">
                  {homeCity || 'Home City'} → {currentDestination || 'Next Stop'}
                </p>
                <p className="text-xs text-[#7A3B5B]">
                  {travelVibe} · {avatarConfig.mood}
                </p>
              </div>
            </div>

            {/* Mood Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#3D0824]">
                Meetup Mood
              </label>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAvatarConfig((prev) => ({ ...prev, mood: m }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      avatarConfig.mood === m
                        ? 'bg-[#DB2777] text-white'
                        : 'bg-[#FFF7FA] border border-[#F5C6DB] text-[#7A3B5B] hover:text-[#3D0824]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Studio Controls + Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white border border-[#F5C6DB] rounded-2xl p-6 space-y-6"
          >
            {/* Appearance Controls */}
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                Customize Appearance
              </h3>

              {/* Skin Tone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#7A3B5B]">
                  Skin Tone
                </label>
                <div className="flex flex-wrap gap-2">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() =>
                        setAvatarConfig((prev) => ({ ...prev, skinTone: tone.hex }))
                      }
                      title={tone.label}
                      className={`w-9 h-9 rounded-xl border-2 cursor-pointer transition-transform ${
                        avatarConfig.skinTone === tone.hex
                          ? 'border-[#DB2777] scale-110'
                          : 'border-[#F5C6DB]'
                      }`}
                      style={{ backgroundColor: tone.hex }}
                      aria-label={tone.label}
                    />
                  ))}
                </div>
              </div>

              {/* Hair Style & Color */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#7A3B5B]">
                    Hairstyle
                  </label>
                  <select
                    value={avatarConfig.hairStyle}
                    onChange={(e) =>
                      setAvatarConfig((prev) => ({
                        ...prev,
                        hairStyle: e.target.value as AvatarConfig['hairStyle'],
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs font-medium text-[#3D0824]"
                  >
                    {HAIR_STYLES.map((hs) => (
                      <option key={hs.id} value={hs.id}>
                        {hs.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#7A3B5B]">
                    Hair Color
                  </label>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {HAIR_COLORS.map((hc) => (
                      <button
                        key={hc.id}
                        type="button"
                        onClick={() =>
                          setAvatarConfig((prev) => ({ ...prev, hairColor: hc.hex }))
                        }
                        title={hc.label}
                        className={`w-8 h-8 rounded-lg border-2 cursor-pointer ${
                          avatarConfig.hairColor === hc.hex
                            ? 'border-[#DB2777] scale-110'
                            : 'border-[#F5C6DB]'
                        }`}
                        style={{ backgroundColor: hc.hex }}
                        aria-label={hc.label}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Outfit Style & Color */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#7A3B5B]">
                    Travel Outfit
                  </label>
                  <select
                    value={avatarConfig.outfitStyle}
                    onChange={(e) =>
                      setAvatarConfig((prev) => ({
                        ...prev,
                        outfitStyle: e.target.value as AvatarConfig['outfitStyle'],
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs font-medium text-[#3D0824]"
                  >
                    {OUTFIT_STYLES.map((os) => (
                      <option key={os.id} value={os.id}>
                        {os.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#7A3B5B]">
                    Outfit Color
                  </label>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {OUTFIT_COLORS.map((oc) => (
                      <button
                        key={oc.id}
                        type="button"
                        onClick={() =>
                          setAvatarConfig((prev) => ({ ...prev, outfitColor: oc.hex }))
                        }
                        title={oc.label}
                        className={`w-8 h-8 rounded-lg border-2 cursor-pointer ${
                          avatarConfig.outfitColor === oc.hex
                            ? 'border-[#3D0824] scale-110'
                            : 'border-[#F5C6DB]'
                        }`}
                        style={{ backgroundColor: oc.hex }}
                        aria-label={oc.label}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Accessories & Backdrop */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#7A3B5B]">
                    Accessory
                  </label>
                  <select
                    value={avatarConfig.accessory}
                    onChange={(e) =>
                      setAvatarConfig((prev) => ({
                        ...prev,
                        accessory: e.target.value as AvatarConfig['accessory'],
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs font-medium text-[#3D0824]"
                  >
                    {ACCESSORIES.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#7A3B5B]">
                    Backdrop Scene
                  </label>
                  <select
                    value={avatarConfig.backdrop}
                    onChange={(e) =>
                      setAvatarConfig((prev) => ({
                        ...prev,
                        backdrop: e.target.value as AvatarConfig['backdrop'],
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs font-medium text-[#3D0824]"
                  >
                    {BACKDROPS.map((bg) => (
                      <option key={bg.id} value={bg.id}>
                        {bg.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Profile Card Details */}
            <div className="pt-5 border-t border-[#FCE7F1] space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                Traveler Meetup Card
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your nickname or full name"
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Home City
                  </label>
                  <input
                    type="text"
                    required
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                    placeholder="e.g. New Delhi, London"
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Next Destination
                  </label>
                  <input
                    type="text"
                    required
                    value={currentDestination}
                    onChange={(e) => setCurrentDestination(e.target.value)}
                    placeholder="e.g. Jaipur, Goa, Tokyo"
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                    Travel Style
                  </label>
                  <select
                    value={travelVibe}
                    onChange={(e) => setTravelVibe(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824]"
                  >
                    {TRAVEL_VIBES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#7A3B5B] mb-1">
                  Intro Bio (What would you like to do with travel buddies?)
                </label>
                <textarea
                  rows={2}
                  required
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Looking to share low-budget bus trips, visit famous places at sunrise, and try local street food!"
                  className="w-full p-3 rounded-lg bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#3D0824] cursor-pointer">
                <input
                  type="checkbox"
                  checked={lookingToMeet}
                  onChange={(e) => setLookingToMeet(e.target.checked)}
                  className="accent-[#DB2777]"
                />
                <span>List my avatar in Meet Travelers so people can say hi</span>
              </label>

              {profileError && (
                <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-3 text-xs text-[#831843]">
                  {profileError}
                </div>
              )}
              {profileNotice && (
                <div className="bg-[#FCE7F1] border border-[#DB2777] rounded-xl p-3 text-xs font-medium text-[#3D0824]">
                  {profileNotice}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-3 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {user
                  ? savingProfile
                    ? 'Saving Avatar...'
                    : 'Save Avatar & Publish Profile'
                  : 'Sign In to Save Your Avatar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: LIVE TRAVELER LOUNGE (REAL WEBSOCKET CHAT) */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Rooms & Direct Chats Sidebar */}
          <div className="lg:col-span-4 bg-white border border-[#F5C6DB] rounded-2xl p-5 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#9D174D]">
                {wsConnected ? 'Connected Live' : 'Connecting...'} · {activeSocketCount} online
              </p>
              <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                Meetup Rooms
              </h3>
            </div>

            <div className="space-y-1.5">
              {PUBLIC_ROOMS.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => void switchRoom(room.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    activeRoom === room.id
                      ? 'bg-[#DB2777] text-white'
                      : 'bg-[#FFF7FA] border border-[#F5C6DB] text-[#3D0824] hover:border-[#DB2777]'
                  }`}
                >
                  {room.label}
                </button>
              ))}
            </div>

            {acceptedDmRooms.length > 0 && (
              <div className="pt-4 border-t border-[#FCE7F1] space-y-2">
                <p className="text-xs font-semibold text-[#9D174D]">
                  Direct Meetup Chats
                </p>
                <div className="space-y-1.5">
                  {acceptedDmRooms.map((dm) => (
                    <button
                      key={dm.roomId}
                      type="button"
                      onClick={() => void switchRoom(dm.roomId)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        activeRoom === dm.roomId
                          ? 'bg-[#DB2777] text-white'
                          : 'bg-[#FCE7F1]/70 border border-[#F5C6DB] text-[#3D0824] hover:border-[#DB2777]'
                      }`}
                    >
                      {dm.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Chat Panel */}
          <div className="lg:col-span-8 bg-white border border-[#F5C6DB] rounded-2xl flex flex-col h-[520px] overflow-hidden">
            <div className="bg-[#FCE7F1]/70 border-b border-[#F5C6DB] px-5 py-3.5 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#3D0824]">
                  {PUBLIC_ROOMS.find((r) => r.id === activeRoom)?.label ||
                    acceptedDmRooms.find((d) => d.roomId === activeRoom)?.label ||
                    'Traveler Chat'}
                </p>
                <p className="text-[11px] text-[#7A3B5B]">
                  Say hello, coordinate bus/train times, or plan famous landmark meetups.
                </p>
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="px-3 py-1.5 rounded-lg bg-[#DB2777] text-white text-xs font-semibold cursor-pointer"
                >
                  Sign In to Chat
                </button>
              )}
            </div>

            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#FFF7FA]"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-[#7A3B5B]">
                  <MessageCircle className="w-6 h-6 text-[#BE185D]" />
                  <p className="text-sm font-semibold text-[#3D0824]">
                    No messages in this room yet
                  </p>
                  <p className="text-xs max-w-xs">
                    Introduce your avatar and share where you are traveling next!
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = user?.userId === msg.senderUserId;
                  return (
                    <div
                      key={msg.messageId}
                      className={`flex items-end gap-2.5 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isMine && <TravelerAvatar config={msg.senderAvatar} size="xs" />}
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 ${
                          isMine
                            ? 'bg-[#DB2777] text-white'
                            : 'bg-white border border-[#F5C6DB] text-[#3D0824]'
                        }`}
                      >
                        <p
                          className={`text-[10px] font-semibold ${
                            isMine ? 'text-[#FCE7F1]' : 'text-[#9D174D]'
                          }`}
                        >
                          {msg.senderName}
                        </p>
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                      </div>
                      {isMine && <TravelerAvatar config={msg.senderAvatar} size="xs" />}
                    </div>
                  );
                })
              )}
            </div>

            {chatError && (
              <div className="bg-[#FCE7F1] border-t border-[#DB2777] px-4 py-2 text-xs text-[#831843]">
                {chatError}
              </div>
            )}

            <form
              onSubmit={handleSendChat}
              className="p-3.5 border-t border-[#F5C6DB] bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  user
                    ? 'Write a message to fellow travelers...'
                    : 'Sign in first to post in the live meetup lounge...'
                }
                className="flex-1 h-10 px-3.5 rounded-xl bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824] placeholder:text-[#B87A98] focus:outline-none focus:ring-2 focus:ring-[#DB2777]"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="h-10 px-4 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Say Hi / Meetup Invite Modal */}
      {inviteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#3D0824]/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSendInvite}
            className="bg-white border border-[#F5C6DB] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <TravelerAvatar config={inviteTarget.avatarConfig} size="md" />
              <div>
                <p className="text-xs font-medium text-[#9D174D]">Meetup Invite</p>
                <h3 className="font-display text-xl font-semibold text-[#3D0824]">
                  Say Hi to {inviteTarget.displayName}
                </h3>
                <p className="text-xs text-[#7A3B5B]">
                  Heading to {inviteTarget.currentDestination}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#7A3B5B] mb-1.5">
                Your Note
              </label>
              <textarea
                rows={3}
                required
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#FFF7FA] border border-[#F5C6DB] text-xs text-[#3D0824]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setInviteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#F5C6DB] text-xs font-medium text-[#3D0824] hover:bg-[#FCE7F1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={inviteSending}
                className="px-4 py-2 rounded-lg bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {inviteSending ? 'Sending...' : 'Send Meetup Hello'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
