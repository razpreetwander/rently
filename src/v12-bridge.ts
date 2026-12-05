import { signInWithGoogle, logoutUser } from './services/firebase';
import {
  PREMIUM_PLANS,
  initAdMob,
  isNativeAdMobAvailable,
  purchaseGooglePlaySubscription,
  triggerNativeRewardedAd,
} from './services/billingAndAds';
import { getCurrentCoords, openWhatsApp, shareItem } from './utils/geo';

export interface RentalNativeBridge {
  googleSignIn: () => Promise<{ email: string; name: string; uid: string }>;
  logout: () => Promise<void>;
  getCurrentLocation: () => Promise<{ lat: number; lng: number }>;
  isNativeAdMob: () => boolean;
  showRewardedAd: () => Promise<boolean>;
  purchasePlan: (plan: 'monthly' | 'yearly') => Promise<{ success: boolean; provider: string }>;
  purchaseSku: (sku: string) => Promise<{ success: boolean; provider: string }>;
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

window.__RENTAL_NATIVE__ = {
  googleSignIn: async () => {
    const user = await signInWithGoogle();
    return { email: user.email, name: user.displayName, uid: user.uid };
  },
  logout: logoutUser,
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
  openWhatsApp,
  shareItem: (title, text) => shareItem(title, text, window.location.href),
  plans: PREMIUM_PLANS,
};
