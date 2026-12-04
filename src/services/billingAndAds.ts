import { Capacitor, registerPlugin } from '@capacitor/core';
import { AdMob, RewardAdPluginEvents } from '@capacitor-community/admob';
import type { SubscriptionPlan, UserProfile } from '../types';

// Official Google AdMob Test Rewarded Ad Unit ID (safe for testing, replace in .env for release)
export const TEST_ADMOB_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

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

interface PlayBillingPluginInterface {
  purchaseSubscription(options: { sku: string }): Promise<{
    success: boolean;
    provider?: 'google_play';
    orderId?: string;
    cancelled?: boolean;
    fallbackAllowed?: boolean;
    reason?: string;
  }>;
}

const PlayBilling = registerPlugin<PlayBillingPluginInterface>('PlayBilling');

let adMobInitialized = false;

export async function initAdMob(): Promise<void> {
  if (!Capacitor.isNativePlatform() || adMobInitialized) return;
  try {
    await AdMob.initialize({
      initializeForTesting: !import.meta.env.VITE_ADMOB_REWARDED_AD_UNIT_ID,
    });
    adMobInitialized = true;
  } catch {
    // Will fallback gracefully if AdMob init fails
  }
}

export function hasActivePremium(profile: UserProfile | null): boolean {
  if (!profile?.subscription?.active) return false;
  if (!profile.subscription.expiresAt) return true;
  return profile.subscription.expiresAt > Date.now();
}

export async function purchaseGooglePlaySubscription(
  plan: Exclude<SubscriptionPlan, 'none'>
): Promise<{
  success: boolean;
  provider: 'google_play' | 'demo';
  expiresAt: number;
}> {
  const details = PREMIUM_PLANS[plan];

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await PlayBilling.purchaseSubscription({ sku: details.sku });
      if (res.success) {
        return {
          success: true,
          provider: 'google_play',
          expiresAt: Date.now() + details.durationMs,
        };
      }
      if (res.cancelled) {
        return { success: false, provider: 'google_play', expiresAt: 0 };
      }
      // If sideloaded (not installed from Play Store), allow test checkout fallback
    } catch {
      // Fallback to test checkout
    }
  }

  await new Promise((r) => setTimeout(r, 800));
  return {
    success: true,
    provider: 'demo',
    expiresAt: Date.now() + details.durationMs,
  };
}

export function isNativeAdMobAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export async function triggerNativeRewardedAd(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const envUnit = import.meta.env.VITE_ADMOB_REWARDED_AD_UNIT_ID;
  const adId = envUnit || TEST_ADMOB_REWARDED_ID;
  const isTesting = !envUnit;

  try {
    await initAdMob();
    let rewarded = false;
    const rewardListener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      rewarded = true;
    });

    await AdMob.prepareRewardVideoAd({ adId, isTesting });
    await AdMob.showRewardVideoAd();
    await rewardListener.remove();
    return rewarded;
  } catch {
    return false;
  }
}
