export type TravelCategory = 'flight' | 'train' | 'bus' | 'hotel';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'AED' | 'SGD';

export interface TravelListing {
  id: string;
  category: TravelCategory;
  title: string;
  operator: string;
  code: string;
  origin?: string;
  destination?: string;
  location?: string;
  departureTime?: string;
  arrivalTime?: string;
  duration?: string;
  cabinOrClass: string;
  amenities: string[];
  price: number;
  priceUnit: 'passenger' | 'night';
  totalCapacity: number;
  availableCount: number;
  rating: number;
  isDemoData: true;
}

export type UserRole = 'traveler' | 'admin';

export interface UserPublic {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  snsSubscribed: boolean;
  createdAt: string;
}

export interface BookingRecord {
  pk: string;
  sk: string;
  bookingId: string;
  userId: string;
  category: TravelCategory;
  listingId: string;
  title: string;
  operator: string;
  code: string;
  origin?: string;
  destination?: string;
  location?: string;
  travelDate?: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  guests: number;
  currency: CurrencyCode;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  createdAt: string;
  cancelledAt?: string;
  cancellationReason?: string;
  isDemoData: true;
}

export interface SnsNotification {
  id: string;
  pk: string;
  sk: string;
  userId: string;
  topicArn: string;
  eventType: 'BOOKING_CONFIRMED' | 'BOOKING_CANCELLED' | 'SUBSCRIPTION_CONFIRMED';
  subject: string;
  message: string;
  recipientMasked: string;
  sentAt: string;
}

export interface SearchQuery {
  category: TravelCategory;
  origin?: string;
  destination?: string;
  location?: string;
  date?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  budgetOnly?: boolean;
}

export interface TravelMatePost {
  mateId: string;
  userId: string;
  hostName: string;
  destination: string;
  country: string;
  lat: number;
  lng: number;
  startDate: string;
  endDate: string;
  travelStyle: string;
  spotsOpen: number;
  bio: string;
  contactNote: string;
  createdAt: string;
}

export interface DestinationInfo {
  name: string;
  formattedAddress: string;
  country: string;
  lat: number;
  lng: number;
  timeZoneId: string;
  timeZoneName: string;
  rawOffsetSeconds: number;
  dstOffsetSeconds: number;
  timeSource: 'google-timezone' | 'solar-estimate';
  temperatureC: number;
  feelsLikeC: number;
  weatherLabel: string;
  weatherType: string;
  humidityPercent: number;
  windKmh: number;
  isDaytime: boolean;
  weatherSource: 'google-weather' | 'climate-estimate';
}

export interface AdminOverview {
  officialWebsiteUrl: string;
  sharedWebsiteUrl: string;
  adminEmail: string;
  stats: {
    totalUsers: number;
    totalBookings: number;
    confirmedBookings: number;
    cancelledBookings: number;
    totalTravelMates: number;
  };
  users: UserPublic[];
  bookings: (BookingRecord & { travelerEmail?: string; travelerName?: string })[];
  travelMates: TravelMatePost[];
}

export interface AvatarConfig {
  skinTone: string;
  hairStyle: 'waves' | 'bob' | 'curly' | 'bun' | 'short' | 'parted' | 'puffs';
  hairColor: string;
  outfitStyle: 'trench' | 'hoodie' | 'jacket' | 'linen' | 'blazer';
  outfitColor: string;
  accessory: 'none' | 'sunglasses' | 'glasses' | 'beret' | 'camera';
  backdrop: 'blush' | 'rose' | 'sunset' | 'plum' | 'sakura';
  mood: string;
}

export interface TravelerAvatarProfile {
  userId: string;
  displayName: string;
  homeCity: string;
  currentDestination: string;
  travelVibe: string;
  bio: string;
  avatarConfig: AvatarConfig;
  lookingToMeet: boolean;
  updatedAt: string;
}

export interface MeetupConnection {
  connectionId: string;
  fromUserId: string;
  toUserId: string;
  fromName: string;
  toName: string;
  fromAvatar: AvatarConfig;
  toAvatar: AvatarConfig;
  message: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt: string;
}

export interface MeetupChatMessage {
  messageId: string;
  roomId: string;
  senderUserId: string;
  senderName: string;
  senderAvatar: AvatarConfig;
  text: string;
  createdAt: string;
}
