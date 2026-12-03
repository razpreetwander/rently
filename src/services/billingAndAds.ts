import type { SubscriptionPlan, UserProfile } from '../types';

export const PREMIUM_PLANS = {
  monthly: {
    id: 'monthly' as const,
    sku: import.meta.env.VITE_PLAY_BILLING_MONTHLY_SKU || 'rently_premium_monthly_79',
    title: 'Monthly Ad-Free',
    price: 79,
    periodLabel: 'month',
    durationMs: 30 * 24 * 60 * 60 * 1000,
    badge: 'Flexible',
  },
  yearly: {
    id: 'yearly' as const,
    sku: import.meta.env.VITE_PLAY_BILLING_YEARLY_SKU || 'rently_premium_yearly_699',
    title: 'Yearly Ad-Free',
    price: 699,
    periodLabel: 'year',
    durationMs: 365 * 24 * 60 * 60 * 1000,
    badge: 'Save 26%',
  },
};

export function hasActivePremium(profile: UserProfile | null): boolean {
  if (!profile?.subscription?.active) return false;
  if (!profile.subscription.expiresAt) return true;
  return profile.subscription.expiresAt > Date.now();
}

export interface NativePlayBillingBridge {
  purchaseSubscription?: (sku: string) => Promise<{ success: boolean; transactionId?: string }>;
}

declare global {
  interface Window {
    RentlyPlayBilling?: NativePlayBillingBridge;
    RentlyAdMob?: {
      showRewardedAd?: (adUnitId: string) => Promise<boolean>;
    };
  }
}

export async function purchaseGooglePlaySubscription(
  plan: Exclude<SubscriptionPlan, 'none'>
): Promise<{
  success: boolean;
  provider: 'google_play' | 'demo';
  expiresAt: number;
}> {
  const details = PREMIUM_PLANS[plan];

  // If running inside Android Capacitor / WebView with Google Play Billing bridge
  if (window.RentlyPlayBilling?.purchaseSubscription) {
    const res = await window.RentlyPlayBilling.purchaseSubscription(details.sku);
    return {
      success: res.success,
      provider: 'google_play',
      expiresAt: Date.now() + details.durationMs,
    };
  }

  // Simulated Google Play Billing checkout for Web / PWA testing
  await new Promise((r) => setTimeout(r, 900));
  return {
    success: true,
    provider: 'demo',
    expiresAt: Date.now() + details.durationMs,
  };
}

export function isNativeAdMobAvailable(): boolean {
  return Boolean(window.RentlyAdMob?.showRewardedAd);
}

export async function triggerNativeRewardedAd(): Promise<boolean> {
  const unitId = import.meta.env.VITE_ADMOB_REWARDED_AD_UNIT_ID || 'ca-app-pub-demo/rewarded';
  if (window.RentlyAdMob?.showRewardedAd) {
    return window.RentlyAdMob.showRewardedAd(unitId);
  }
  return false;
}
