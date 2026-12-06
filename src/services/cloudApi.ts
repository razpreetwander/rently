import { Capacitor, registerPlugin } from '@capacitor/core';

export const WORKER_URL = 'https://rental-worker.xsupream.workers.dev';
export const SUPABASE_URL = 'https://tnprgflwkulpybfruepo.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_MxBBgNI_H0yNIMJF2U2X5Q_tyccuhEn';

interface CloudApiPlugin {
  postWorker(options: { path: string; body: Record<string, unknown> }): Promise<Record<string, unknown>>;
  nearbyListings(options: { lat: number; lng: number; km: number }): Promise<{ items: unknown[] }>;
  uploadJpeg(options: { dataUrl: string }): Promise<{ url?: string; key?: string }>;
}

const CloudApi = registerPlugin<CloudApiPlugin>('CloudApi');

export async function fetchNearbyListings(
  lat: number,
  lng: number,
  km = 5
): Promise<unknown[]> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await CloudApi.nearbyListings({ lat, lng, km });
      return Array.isArray(res.items) ? res.items : [];
    } catch {
      // Fallback to fetch
    }
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/nearby_listings`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_lat: lat, p_lng: lng, p_km: km }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return (await res.json()) as unknown[];
}

export async function postToWorker(
  path: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (Capacitor.isNativePlatform()) {
    return CloudApi.postWorker({ path, body });
  }
  const res = await fetch(`${WORKER_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Worker ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const bstr = atob(parts[1] || parts[0]);
  const u8 = new Uint8Array(bstr.length);
  for (let i = 0; i < bstr.length; i++) u8[i] = bstr.charCodeAt(i);
  return new Blob([u8], { type: 'image/jpeg' });
}

export async function uploadImageWithBackup(dataUrl: string, idToken?: string): Promise<string> {
  // 1. Primary: Cloudflare R2 via Worker (raw Content-Type: image/jpeg bytes)
  try {
    if (Capacitor.isNativePlatform()) {
      const res = await CloudApi.uploadJpeg({ dataUrl });
      if (typeof res.url === 'string' && res.url) {
        return res.url;
      }
    } else if (idToken) {
      const blob = dataUrlToBlob(dataUrl);
      const res = await fetch(`${WORKER_URL}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'image/jpeg',
        },
        body: blob,
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) return json.url;
      }
    }
  } catch {
    // Fall through to Cloudinary backup
  }

  // 2. Backup: Cloudinary unsigned upload (when configured in .env)
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (cloudName && uploadPreset) {
    try {
      const form = new FormData();
      form.append('file', dataUrl);
      form.append('upload_preset', uploadPreset);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: form,
      });
      if (res.ok) {
        const json = (await res.json()) as { secure_url?: string };
        if (json.secure_url) return json.secure_url;
      }
    } catch {
      // Fallback to compressed dataUrl
    }
  }

  return dataUrl;
}

export async function pingSupabase(): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
  } catch {
    // Ignore offline
  }
}
