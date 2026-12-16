import type {
  AdminOverview,
  AvatarConfig,
  BookingRecord,
  CurrencyCode,
  DestinationInfo,
  MeetupChatMessage,
  MeetupConnection,
  SearchQuery,
  SnsNotification,
  TravelCategory,
  TravelListing,
  TravelMatePost,
  TravelerAvatarProfile,
  UserPublic,
} from '../types/travel.ts';

// Hold Bearer token strictly in JS memory (never localStorage/sessionStorage)
// alongside Partitioned SameSite=None HttpOnly cookies for iframe-safe auth.
let memoryAuthToken: string | null = null;

export function getMemoryAuthToken(): string | null {
  return memoryAuthToken;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'TravelGoRose',
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (
    res.status === 429 ||
    data?.quotaExceeded === true ||
    data?.error?.status === 'RESOURCE_EXHAUSTED'
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function fetchMe(): Promise<{ user: UserPublic | null }> {
  return requestJson('/api/auth/me');
}

export function fetchAdminStatus(): Promise<{
  adminEmail: string;
  adminClaimed: boolean;
  hasEnvPasscode: boolean;
}> {
  return requestJson('/api/auth/admin-status');
}

export async function claimAdminAccount(payload: {
  email: string;
  name?: string;
  password?: string;
  passcode?: string;
}): Promise<{ user: UserPublic }> {
  const data = await requestJson<{ user: UserPublic; token?: string }>(
    '/api/auth/claim-admin',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  if (data.token) {
    memoryAuthToken = data.token;
  }
  return { user: data.user };
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: UserPublic }> {
  const data = await requestJson<{ user: UserPublic; token?: string }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  if (data.token) {
    memoryAuthToken = data.token;
  }
  return { user: data.user };
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ user: UserPublic }> {
  const data = await requestJson<{ user: UserPublic; token?: string }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  if (data.token) {
    memoryAuthToken = data.token;
  }
  return { user: data.user };
}

export async function logoutUser(): Promise<{ ok: boolean }> {
  try {
    return await requestJson('/api/auth/logout', { method: 'POST' });
  } finally {
    memoryAuthToken = null;
  }
}

export function fetchSiteInfo(): Promise<{
  officialWebsiteUrl: string;
  sharedWebsiteUrl: string;
  adminEmail: string;
}> {
  return requestJson('/api/admin/site-info');
}

export function fetchAdminOverview(): Promise<AdminOverview> {
  return requestJson('/api/admin/overview');
}

export function adminDeleteTravelMate(
  mateId: string
): Promise<{ ok: boolean; deletedMateId: string }> {
  return requestJson(`/api/admin/travel-mates/${encodeURIComponent(mateId)}`, {
    method: 'DELETE',
  });
}

export function fetchDestinationInfo(params: {
  lat: number;
  lng: number;
  name?: string;
  address?: string;
  utcOffsetMinutes?: number;
}): Promise<DestinationInfo> {
  const qs = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
  });
  if (params.name) qs.set('name', params.name);
  if (params.address) qs.set('address', params.address);
  if (typeof params.utcOffsetMinutes === 'number') {
    qs.set('utcOffsetMinutes', String(params.utcOffsetMinutes));
  }
  return requestJson(`/api/maps/destination-info?${qs.toString()}`);
}

export function askAiAssistant(payload: {
  message: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
  context?: { view?: string; currency?: string; destinationName?: string };
}): Promise<{ reply: string }> {
  return requestJson('/api/ai/assistant', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchTravelMates(params?: {
  destination?: string;
  lat?: number;
  lng?: number;
}): Promise<{ travelMates: TravelMatePost[] }> {
  const qs = new URLSearchParams();
  if (params?.destination) qs.set('destination', params.destination);
  if (typeof params?.lat === 'number') qs.set('lat', String(params.lat));
  if (typeof params?.lng === 'number') qs.set('lng', String(params.lng));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson(`/api/travel-mates${suffix}`);
}

export function createTravelMate(payload: {
  destination: string;
  country?: string;
  lat: number;
  lng: number;
  startDate: string;
  endDate: string;
  travelStyle: string;
  spotsOpen: number;
  bio: string;
  contactNote: string;
}): Promise<{ travelMate: TravelMatePost }> {
  return requestJson('/api/travel-mates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteTravelMate(
  mateId: string
): Promise<{ ok: boolean; deletedMateId: string }> {
  return requestJson(`/api/travel-mates/${encodeURIComponent(mateId)}`, {
    method: 'DELETE',
  });
}

export function searchTravel(query: SearchQuery): Promise<{
  category: TravelCategory;
  isDemoData: boolean;
  count: number;
  results: TravelListing[];
}> {
  const params = new URLSearchParams();
  params.set('category', query.category);
  if (query.origin) params.set('origin', query.origin);
  if (query.destination) params.set('destination', query.destination);
  if (query.location) params.set('location', query.location);
  if (query.date) params.set('date', query.date);
  if (query.checkIn) params.set('checkIn', query.checkIn);
  if (query.checkOut) params.set('checkOut', query.checkOut);
  if (query.guests) params.set('guests', String(query.guests));
  return requestJson(`/api/search?${params.toString()}`);
}

export function fetchBookings(): Promise<{ bookings: BookingRecord[] }> {
  return requestJson('/api/bookings');
}

export function fetchBookingById(id: string): Promise<{ booking: BookingRecord }> {
  return requestJson(`/api/bookings/${encodeURIComponent(id)}`);
}

export function createBooking(payload: {
  listingId: string;
  guests: number;
  currency?: CurrencyCode;
  travelDate?: string;
  checkIn?: string;
  checkOut?: string;
}): Promise<{ booking: BookingRecord; notification: SnsNotification | null }> {
  return requestJson('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelBooking(
  bookingId: string,
  reason: string
): Promise<{ booking: BookingRecord; notification: SnsNotification | null }> {
  return requestJson(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function fetchNotifications(): Promise<{
  topicArn: string;
  subscribed: boolean;
  notifications: SnsNotification[];
}> {
  return requestJson('/api/notifications');
}

export function toggleSnsSubscription(subscribed: boolean): Promise<{ user: UserPublic }> {
  return requestJson('/api/notifications/subscribe', {
    method: 'POST',
    body: JSON.stringify({ subscribed }),
  });
}

export function fetchSocialProfiles(): Promise<{
  profiles: TravelerAvatarProfile[];
  myProfile: TravelerAvatarProfile | null;
}> {
  return requestJson('/api/social/profiles');
}

export function saveSocialProfile(payload: {
  displayName: string;
  homeCity: string;
  currentDestination: string;
  travelVibe: string;
  bio: string;
  avatarConfig: AvatarConfig;
  lookingToMeet: boolean;
}): Promise<{ profile: TravelerAvatarProfile }> {
  return requestJson('/api/social/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchMeetupConnections(): Promise<{ connections: MeetupConnection[] }> {
  return requestJson('/api/social/connections');
}

export function sendMeetupConnection(payload: {
  toUserId: string;
  message: string;
}): Promise<{ connection: MeetupConnection }> {
  return requestJson('/api/social/connections', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function respondMeetupConnection(
  connectionId: string,
  status: 'ACCEPTED' | 'DECLINED'
): Promise<{ connection: MeetupConnection }> {
  return requestJson(`/api/social/connections/${encodeURIComponent(connectionId)}/respond`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export function fetchRoomMessages(roomId: string): Promise<{
  roomId: string;
  messages: MeetupChatMessage[];
}> {
  return requestJson(`/api/social/messages?roomId=${encodeURIComponent(roomId)}`);
}
