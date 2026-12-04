import type { Listing, RentalQuery, UserProfile } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const LS_LISTINGS = 'rently_listings_v1';
const LS_QUERIES = 'rently_queries_v1';
const LS_PROFILE = 'rently_profile_v1';

export const KYC_PRICE_THRESHOLD = 5000;

export const DEFAULT_SEED_LISTINGS: Listing[] = [
  {
    id: 1,
    type: 'offer',
    title: 'Bright 1BHK near metro',
    cat: 'Rooms',
    price: 7500,
    per: 'month',
    dep: 15000,
    area: 'Laxmi Nagar, Delhi',
    lat: 28.63,
    lng: 77.277,
    desc: '24x7 water, balcony, 5 min walk to metro. Bachelors welcome.',
    x: { Type: '1BHK', Furnished: 'Semi', Floor: '2', AC: 'Yes', 'Min Duration': '3 months' },
    photos: [],
    available: true,
    owner: { uid: 'seed-rakesh', name: 'Rakesh S.', phone: '9811234567', v: true },
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 2,
    type: 'offer',
    title: 'iPhone 14 for a week',
    cat: 'Electronics',
    price: 350,
    per: 'day',
    dep: 12000,
    area: 'Connaught Place, Delhi',
    lat: 28.63,
    lng: 77.22,
    desc: 'Great for a trip or a trial run before buying. Original charger & MagSafe case included.',
    x: { Condition: 'Like new', Brand: 'Apple', Delivery: 'Pickup only' },
    photos: [],
    available: true,
    owner: { uid: 'seed-aman', name: 'Aman K.', phone: '9818765432', v: true },
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 3,
    type: 'offer',
    title: 'Yamaha acoustic guitar',
    cat: 'Music',
    price: 250,
    per: 'day',
    dep: 3000,
    area: 'Hauz Khas, Delhi',
    lat: 28.55,
    lng: 77.2,
    desc: 'Comes with a padded gig bag, capo, and picks. Perfect for events or practice.',
    x: { Condition: 'Good', Brand: 'Yamaha F310', Delivery: 'Pickup / Local drop' },
    photos: [],
    available: true,
    owner: { uid: 'seed-neha', name: 'Neha M.', phone: '9871239876', v: false },
    createdAt: Date.now() - 86400000 * 1.5,
  },
  {
    id: 4,
    type: 'offer',
    title: 'Royal Enfield Classic 350',
    cat: 'Vehicles',
    price: 1200,
    per: 'day',
    dep: 5000,
    area: 'Karol Bagh, Delhi',
    lat: 28.65,
    lng: 77.19,
    desc: 'Helmet included, valid RC & insurance documents. Driving license mandatory at pickup.',
    x: { Condition: 'Excellent', Brand: 'Royal Enfield', Fuel: 'Petrol (not included)' },
    photos: [],
    available: true,
    owner: { uid: 'seed-amit', name: 'Amit D.', phone: '9899112233', v: true },
    createdAt: Date.now() - 86400000,
  },
  {
    id: 5,
    type: 'offer',
    title: 'Window AC 1.5 ton',
    cat: 'Appliances',
    price: 400,
    per: 'day',
    dep: 3000,
    area: 'Dwarka, Delhi',
    lat: 28.59,
    lng: 77.05,
    desc: 'Ideal for guests or events. Installation & stabilizer available at extra cost.',
    x: { Condition: 'Good', Brand: 'Voltas', Delivery: 'Delivery available' },
    photos: [],
    available: true,
    owner: { uid: 'seed-sunita', name: 'Sunita R.', phone: '9810445566', v: false },
    createdAt: Date.now() - 3600000 * 18,
  },
  {
    id: 6,
    type: 'want',
    title: 'Looking for a single room',
    cat: 'Rooms',
    price: 6000,
    per: 'month',
    dep: 0,
    area: 'Noida Sector 62',
    lat: 28.62,
    lng: 77.36,
    desc: 'Non-smoker, quiet and tidy. Can move in this month.',
    x: { Occupation: 'Working professional', Hometown: 'Jaipur' },
    photos: [],
    available: true,
    owner: { uid: 'seed-priya', name: 'Priya T.', phone: '9822334455', v: true },
    createdAt: Date.now() - 3600000 * 10,
  },
  {
    id: 7,
    type: 'want',
    title: 'DSLR camera for a weekend shoot',
    cat: 'Electronics',
    price: 900,
    per: 'day',
    dep: 0,
    area: 'Saket, Delhi',
    lat: 28.52,
    lng: 77.21,
    desc: 'Need a camera with a kit lens for 2 days.',
    x: { Duration: '2 days' },
    photos: [],
    available: true,
    owner: { uid: 'seed-karan', name: 'Karan J.', phone: '9833445566', v: false },
    createdAt: Date.now() - 3600000 * 5,
  },
];

export function requiresKycForPrice(price: number): boolean {
  return Number(price) > KYC_PRICE_THRESHOLD;
}

export function loadLocalProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function saveLocalProfile(p: UserProfile | null): void {
  if (!p) {
    localStorage.removeItem(LS_PROFILE);
  } else {
    localStorage.setItem(LS_PROFILE, JSON.stringify(p));
  }
}

export async function syncProfileToServer(p: UserProfile): Promise<void> {
  saveLocalProfile(p);
  try {
    await fetch(`${API_BASE}/api/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
    });
  } catch {
    // Offline/static fallback is already saved in localStorage
  }
}

export async function fetchListings(): Promise<Listing[]> {
  try {
    const res = await fetch(`${API_BASE}/api/listings`);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as Listing[];
      localStorage.setItem(LS_LISTINGS, JSON.stringify(data));
      return data;
    }
  } catch {
    // Fallback to localStorage / seed
  }
  try {
    const raw = localStorage.getItem(LS_LISTINGS);
    if (raw) return JSON.parse(raw) as Listing[];
  } catch {
    // ignore
  }
  localStorage.setItem(LS_LISTINGS, JSON.stringify(DEFAULT_SEED_LISTINGS));
  return DEFAULT_SEED_LISTINGS;
}

export async function createListing(listing: Omit<Listing, 'id' | 'createdAt'>): Promise<Listing> {
  const payload = { ...listing, id: Date.now(), createdAt: Date.now() };
  try {
    const res = await fetch(`${API_BASE}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return (await res.json()) as Listing;
  } catch {
    // Fallback to local
  }
  const existing = await fetchListings();
  const updated = [payload as Listing, ...existing];
  localStorage.setItem(LS_LISTINGS, JSON.stringify(updated));
  return payload as Listing;
}

export async function updateListing(id: number, patch: Partial<Listing>): Promise<Listing | null> {
  try {
    const res = await fetch(`${API_BASE}/api/listings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) return (await res.json()) as Listing;
  } catch {
    // Fallback
  }
  try {
    const raw = localStorage.getItem(LS_LISTINGS);
    if (raw) {
      const arr = (JSON.parse(raw) as Listing[]).map((l) => (l.id === id ? { ...l, ...patch } : l));
      localStorage.setItem(LS_LISTINGS, JSON.stringify(arr));
    }
  } catch {
    // ignore
  }
  return null;
}

export async function deleteListing(id: number): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/listings/${id}`, { method: 'DELETE' });
  } catch {
    // Fallback
  }
  try {
    const raw = localStorage.getItem(LS_LISTINGS);
    if (raw) {
      const arr = (JSON.parse(raw) as Listing[]).filter((l) => l.id !== id);
      localStorage.setItem(LS_LISTINGS, JSON.stringify(arr));
    }
  } catch {
    // ignore
  }
}

export async function fetchQueries(): Promise<RentalQuery[]> {
  try {
    const res = await fetch(`${API_BASE}/api/queries`);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as RentalQuery[];
      localStorage.setItem(LS_QUERIES, JSON.stringify(data));
      return data;
    }
  } catch {
    // Fallback
  }
  try {
    const raw = localStorage.getItem(LS_QUERIES);
    return raw ? (JSON.parse(raw) as RentalQuery[]) : [];
  } catch {
    return [];
  }
}

export async function createQuery(
  q: Omit<RentalQuery, 'id' | 'status' | 'createdAt'>
): Promise<RentalQuery> {
  const fallback: RentalQuery = {
    ...q,
    id: `q_${Date.now()}`,
    status: 'pending',
    createdAt: Date.now(),
  };
  try {
    const res = await fetch(`${API_BASE}/api/queries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(q),
    });
    if (res.ok) return (await res.json()) as RentalQuery;
  } catch {
    // Fallback
  }
  const existing = await fetchQueries();
  localStorage.setItem(LS_QUERIES, JSON.stringify([fallback, ...existing]));
  return fallback;
}

export async function updateQueryStatus(
  id: string,
  status: RentalQuery['status']
): Promise<RentalQuery | null> {
  try {
    const res = await fetch(`${API_BASE}/api/queries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) return (await res.json()) as RentalQuery;
  } catch {
    // Fallback
  }
  try {
    const raw = localStorage.getItem(LS_QUERIES);
    if (raw) {
      const arr = (JSON.parse(raw) as RentalQuery[]).map((q) =>
        q.id === id ? { ...q, status } : q
      );
      localStorage.setItem(LS_QUERIES, JSON.stringify(arr));
    }
  } catch {
    // ignore
  }
  return null;
}

export function connectRealtimeWS(
  onMessage: (event: string, payload: unknown) => void
): () => void {
  let ws: WebSocket | null = null;
  let closed = false;

  const connect = () => {
    if (closed) return;
    let url = '';
    if (API_BASE) {
      url = API_BASE.replace(/^http/, 'ws') + '/ws';
    } else if (window.location.hostname === 'localhost' && window.location.port === '5173') {
      url = `ws://${window.location.host}/ws`;
    } else {
      return; // Standalone Capacitor APK without VITE_API_BASE_URL yet
    }

    try {
      ws = new WebSocket(url);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          onMessage(msg.event, msg.payload);
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        if (!closed) {
          setTimeout(connect, 5000);
        }
      };
    } catch {
      // ignore if WS unavailable
    }
  };

  connect();
  return () => {
    closed = true;
    ws?.close();
  };
}
