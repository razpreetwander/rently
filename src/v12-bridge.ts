import { Capacitor, registerPlugin } from '@capacitor/core';
import { signInWithGoogle, logoutUser } from './services/firebase';
import {
  PREMIUM_PLANS,
  initAdMob,
  isNativeAdMobAvailable,
  purchaseGooglePlaySubscription,
  triggerNativeRewardedAd,
} from './services/billingAndAds';
import {
  fetchNearbyListings,
  logCloudError,
  pingSupabase,
  postToWorker,
  uploadImageWithBackup,
} from './services/cloudApi';
import {
  mountLocationMap,
  reverseGeocode,
  searchAreaOSM,
  updateMapZoom,
} from './services/mapService';
import { getCurrentCoords, openWhatsApp, shareItem } from './utils/geo';

interface NativeAuthPlugin {
  googleLogin(): Promise<{
    success: boolean;
    uid?: string;
    name?: string;
    email?: string;
    fallbackAllowed?: boolean;
    reason?: string;
  }>;
  getCurrentUser(): Promise<{
    loggedIn: boolean;
    uid?: string;
    name?: string;
    email?: string;
  }>;
  signOut(): Promise<void>;
}

interface ImageCompressPlugin {
  compressBase64(options: { dataUrl: string; maxBytes?: number }): Promise<{
    dataUrl: string;
    bytes: number;
  }>;
}

const NativeAuth = registerPlugin<NativeAuthPlugin>('NativeAuth');
const ImageCompress = registerPlugin<ImageCompressPlugin>('ImageCompress');

export interface RentalNativeBridge {
  googleSignIn: () => Promise<{ email: string; name: string; uid: string }>;
  getCurrentUser: () => Promise<{ loggedIn: boolean; uid?: string; name?: string; email?: string }>;
  logout: () => Promise<void>;
  getCurrentLocation: () => Promise<{ lat: number; lng: number }>;
  isNativeAdMob: () => boolean;
  showRewardedAd: () => Promise<boolean>;
  purchasePlan: (plan: 'monthly' | 'yearly') => Promise<{ success: boolean; provider: string }>;
  purchaseSku: (sku: string) => Promise<{ success: boolean; provider: string }>;
  compressImage: (dataUrl: string, maxBytes?: number) => Promise<string>;
  uploadImage: (dataUrl: string) => Promise<string>;
  nearbyListings: (lat: number, lng: number, km: number) => Promise<unknown[]>;
  postWorker: (path: string, body: Record<string, unknown>) => Promise<Record<string, unknown>>;
  logError: (tag: string, err: unknown) => void;
  mountMap: (
    el: HTMLElement,
    lat: number,
    lng: number,
    km: number,
    onPick?: (c: { lat: number; lng: number }) => void
  ) => void;
  updateMapZoom: (km: number, lat?: number, lng?: number) => void;
  reverseGeocode: (lat: number, lng: number) => Promise<string>;
  searchAreaOSM: (query: string) => Promise<Array<{ name: string; lat: number; lng: number }>>;
  openWhatsApp: (phone: string, text?: string) => void;
  shareItem: (title: string, text: string) => Promise<boolean>;
  plans: typeof PREMIUM_PLANS;
}

declare global {
  interface Window {
    __RENTAL_NATIVE__?: RentalNativeBridge;
  }
}

initAdMob();
pingSupabase();

window.__RENTAL_NATIVE__ = {
  googleSignIn: async () => {
    if (Capacitor.isNativePlatform()) {
      const res = await NativeAuth.googleLogin();
      if (res.success && res.email) {
        return {
          email: res.email,
          name: res.name || 'Rental User',
          uid: res.uid || '',
        };
      }
      throw new Error(res.reason || 'Google Sign-In failed');
    }
    const user = await signInWithGoogle();
    return { email: user.email, name: user.displayName, uid: user.uid };
  },
  getCurrentUser: async () => {
    if (Capacitor.isNativePlatform()) {
      return NativeAuth.getCurrentUser();
    }
    return { loggedIn: false };
  },
  logout: async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        await NativeAuth.signOut();
      } catch (err) {
        logCloudError('signOut', err);
      }
    }
    await logoutUser();
  },
  getCurrentLocation: getCurrentCoords,
  isNativeAdMob: isNativeAdMobAvailable,
  showRewardedAd: triggerNativeRewardedAd,
  purchasePlan: async (plan) => {
    const res = await purchaseGooglePlaySubscription(plan);
    return { success: res.success, provider: res.provider };
  },
  purchaseSku: async (sku) => {
    const plan = sku.includes('yearly') ? 'yearly' : 'monthly';
    const res = await purchaseGooglePlaySubscription(plan);
    return { success: res.success, provider: res.provider };
  },
  compressImage: async (dataUrl, maxBytes = 100 * 1024) => {
    if (Capacitor.isNativePlatform()) {
      try {
        const res = await ImageCompress.compressBase64({ dataUrl, maxBytes });
        return res.dataUrl;
      } catch (err) {
        logCloudError('compressImage', err);
        throw err;
      }
    }
    return dataUrl;
  },
  uploadImage: uploadImageWithBackup,
  nearbyListings: fetchNearbyListings,
  postWorker: postToWorker,
  logError: logCloudError,
  mountMap: mountLocationMap,
  updateMapZoom,
  reverseGeocode,
  searchAreaOSM,
  openWhatsApp,
  shareItem: (title, text) => shareItem(title, text, window.location.href),
  plans: PREMIUM_PLANS,
};
