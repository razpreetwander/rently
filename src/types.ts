export type PrimaryIntent = 'rent' | 'lend';
export type AppMode = 'lo' | 'do'; // 'lo' = Rent (Leni hai), 'do' = Lend (Deni hai)
export type ListingType = 'offer' | 'want';
export type RentPeriod = 'day' | 'week' | 'month';
export type SortOption = 'near' | 'low' | 'new';
export type SubscriptionPlan = 'none' | 'monthly' | 'yearly';

export interface UserProfile {
  uid: string;
  email?: string;
  photoURL?: string;
  name: string;
  phone: string;
  city: string;
  lat: number;
  lng: number;
  primaryIntent: PrimaryIntent;
  kyc: boolean;
  aadhaarLast4?: string;
  kycAgreedAt?: number;
  subscription: {
    plan: SubscriptionPlan;
    active: boolean;
    expiresAt?: number;
    provider: 'google_play' | 'demo';
  };
}

export interface ListingOwner {
  uid: string;
  name: string;
  phone: string;
  v: boolean; // KYC verified
}

export interface Listing {
  id: number;
  type: ListingType;
  title: string;
  cat: string;
  price: number;
  per: RentPeriod;
  dep: number;
  area: string;
  lat: number;
  lng: number;
  desc: string;
  x: Record<string, string>;
  photos: string[];
  available: boolean;
  owner: ListingOwner;
  createdAt: number;
  d?: number; // computed distance in km
}

export type QueryStatus = 'pending' | 'accepted' | 'declined' | 'completed';

export interface RentalQuery {
  id: string;
  listingId: number;
  listingTitle: string;
  listingPrice: number;
  listingPer: RentPeriod;
  ownerUid: string;
  ownerName: string;
  renterUid: string;
  renterName: string;
  renterPhone: string;
  renterCity: string;
  duration: string;
  startDate: string;
  message: string;
  status: QueryStatus;
  createdAt: number;
  updatedAt?: number;
}

export interface FilterState {
  radiusKm: number;
  maxPrice: number;
  sort: SortOption;
}
