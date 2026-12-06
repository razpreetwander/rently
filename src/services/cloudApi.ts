import { Capacitor, registerPlugin } from '@capacitor/core';

export const WORKER_URL = 'https://rental-worker.xsupream.workers.dev';
export const SUPABASE_URL = 'https://tnprgflwkulpybfruepo.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_MxBBgNI_H0yNIMJF2U2X5Q_tyccuhEn';

interface CloudApiPlugin {
  postWorker(options: { path: string; body: Record<string, unknown> }): Promise<Record<string, unknown>>;
  nearbyListings(options: { lat: number; lng: number; km: number }): Promise<{ items: unknown[] }>;
  uploadJpeg(options: { dataUrl: string }): Promise<{ url?: string; key?: string }>;
  logError(options: { tag: string; message: string }): Promise<void>;
}

const CloudApi = registerPlugin<CloudApiPlugin>('CloudApi');

export function logCloudError(tag: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[${tag}]`, err);
  if (Capacitor.isNativePlatform()) {
    CloudApi.logError({ tag, message }).catch(() => {});
  }
}

export async function fetchNearbyListings(
  lat: number,
  lng: number,
  km = 5
): Promise<unknown[]> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await CloudApi.nearbyListings({ lat, lng, km });
      return Array.isArray(res.items) ? res.items : [];
    } catch (err) {
      logCloudError('nearbyListings', err);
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
      if (typeof res.url === 'string' && res.url.startsWith('https://')) {
        return res.url;
      }
      throw new Error('Invalid R2 upload URL');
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
      if (!res.ok) throw new Error(`R2 upload failed: ${res.status}`);
      const json = (await res.json()) as { url?: string };
      if (typeof json.url === 'string' && json.url.startsWith('https://')) {
        return json.url;
      }
      throw new Error('Missing https URL from R2 /upload');
    }
  } catch (err) {
    logCloudError('R2Upload', err);
  }

  // 2. Fallback: Cloudinary unsigned upload (only runs if R2 fails AND .env keys are set)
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
      if (!res.ok) throw new Error(`Cloudinary upload failed: ${res.status}`);
      const json = (await res.json()) as { secure_url?: string };
      if (typeof json.secure_url === 'string' && json.secure_url.startsWith('https://')) {
        return json.secure_url;
      }
      throw new Error('Missing secure_url from Cloudinary');
    } catch (err) {
      logCloudError('CloudinaryUpload', err);
    }
  }

  throw new Error('Photo upload failed');
}

export async function pingSupabase(): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
  } catch (err) {
    logCloudError('SupabasePing', err);
  }
}
