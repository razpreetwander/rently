import type { Listing, RentalQuery, UserProfile } from '../types';

const LS_LISTINGS = 'rently_listings_v1';
const LS_QUERIES = 'rently_queries_v1';
const LS_PROFILE = 'rently_profile_v1';

export const KYC_PRICE_THRESHOLD = 5000;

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
    await fetch('/api/profile', {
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
    const res = await fetch('/api/listings');
    if (res.ok) {
      const data = (await res.json()) as Listing[];
      localStorage.setItem(LS_LISTINGS, JSON.stringify(data));
      return data;
    }
  } catch {
    // Fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(LS_LISTINGS);
    return raw ? (JSON.parse(raw) as Listing[]) : [];
  } catch {
    return [];
  }
}

export async function createListing(listing: Omit<Listing, 'id' | 'createdAt'>): Promise<Listing> {
  const payload = { ...listing, id: Date.now(), createdAt: Date.now() };
  try {
    const res = await fetch('/api/listings', {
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
    const res = await fetch(`/api/listings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) return (await res.json()) as Listing;
  } catch {
    // Fallback
  }
  return null;
}

export async function deleteListing(id: number): Promise<void> {
  try {
    await fetch(`/api/listings/${id}`, { method: 'DELETE' });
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
    const res = await fetch('/api/queries');
    if (res.ok) {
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
    const res = await fetch('/api/queries', {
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
    const res = await fetch(`/api/queries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) return (await res.json()) as RentalQuery;
  } catch {
    // Fallback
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
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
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
          setTimeout(connect, 4000);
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
