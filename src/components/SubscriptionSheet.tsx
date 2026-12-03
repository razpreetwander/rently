import { useState } from 'react';
import { Check, Crown } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import {
  PREMIUM_PLANS,
  hasActivePremium,
  purchaseGooglePlaySubscription,
} from '../services/billingAndAds';
import type { SubscriptionPlan, UserProfile } from '../types';

interface SubscriptionSheetProps {
  profile: UserProfile;
  onClose: () => void;
  onSubscribed: (sub: UserProfile['subscription']) => void;
  onToast: (msg: string) => void;
}

export function SubscriptionSheet({
  profile,
  onClose,
  onSubscribed,
  onToast,
}: SubscriptionSheetProps) {
  const [selected, setSelected] = useState<Exclude<SubscriptionPlan, 'none'>>('yearly');
  const [processing, setProcessing] = useState(false);
  const active = hasActivePremium(profile);

  const handleSubscribe = async () => {
    setProcessing(true);
    try {
      const res = await purchaseGooglePlaySubscription(selected);
      if (res.success) {
        onSubscribed({
          plan: selected,
          active: true,
          expiresAt: res.expiresAt,
          provider: res.provider,
        });
        onToast('Premium activated! All ads removed.');
        onClose();
      } else {
        onToast('Google Play purchase was cancelled');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <BottomSheet title="Rently Premium" onClose={onClose}>
      <div className="box" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Crown size={30} color="var(--o)" />
        <div>
          <b className="bx-t" style={{ marginBottom: 2 }}>
            {active ? 'Premium Active' : 'Go Ad-Free Forever'}
          </b>
          <span style={{ fontSize: 13, color: 'var(--m)' }}>
            {active
              ? `Your ${profile.subscription.plan} plan is active. Contact numbers unlock instantly.`
              : 'Skip all Rewarded Ads when viewing contact numbers. Billed securely via Google Play.'}
          </span>
        </div>
      </div>

      {(['monthly', 'yearly'] as const).map((key) => {
        const plan = PREMIUM_PLANS[key];
        const isSel = selected === key;
        return (
          <div
            key={key}
            className={`plan-card ${isSel ? 'on' : ''}`}
            onClick={() => setSelected(key)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <b style={{ fontSize: 16 }}>{plan.title}</b>
                <div style={{ fontSize: 12.5, color: 'var(--m)', marginTop: 2 }}>
                  Google Play SKU: {plan.sku}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--o)' }}>
                  ₹{plan.price}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--g)', fontWeight: 700 }}>
                  {plan.badge}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <div className="box" style={{ fontSize: 13, color: 'var(--m)' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <Check size={16} color="var(--g)" /> Instant contact number unlock (0 ads)
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <Check size={16} color="var(--g)" /> Unlimited rental queries &amp; listings
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Check size={16} color="var(--g)" /> Managed &amp; billed via Google Play Store
        </div>
      </div>

      {!active && (
        <button className="btn" onClick={handleSubscribe} disabled={processing}>
          <Crown size={18} />
          {processing
            ? 'Opening Google Play Billing…'
            : `Pay ₹${PREMIUM_PLANS[selected].price} via Google Play`}
        </button>
      )}
    </BottomSheet>
  );
}
