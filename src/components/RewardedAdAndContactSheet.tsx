import { useEffect, useState } from 'react';
import { Crown, MessageCircle, Phone, ShieldAlert } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import {
  hasActivePremium,
  isNativeAdMobAvailable,
  triggerNativeRewardedAd,
} from '../services/billingAndAds';
import { openWhatsApp } from '../utils/geo';
import type { UserProfile } from '../types';

interface RewardedAdAndContactSheetProps {
  targetName: string;
  targetPhone: string;
  itemTitle?: string;
  profile: UserProfile;
  onClose: () => void;
  onOpenPremium: () => void;
}

export function RewardedAdAndContactSheet({
  targetName,
  targetPhone,
  itemTitle,
  profile,
  onClose,
  onOpenPremium,
}: RewardedAdAndContactSheetProps) {
  const isPremium = hasActivePremium(profile);
  const [unlocked, setUnlocked] = useState(isPremium);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [adRunning, setAdRunning] = useState(!isPremium);

  useEffect(() => {
    if (isPremium) {
      setUnlocked(true);
      setAdRunning(false);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    const startFallbackCountdown = () => {
      timer = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            if (timer) clearInterval(timer);
            setAdRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    };

    if (isNativeAdMobAvailable()) {
      triggerNativeRewardedAd().then((ok) => {
        if (cancelled) return;
        if (ok) {
          setUnlocked(true);
          setAdRunning(false);
        } else {
          startFallbackCountdown();
        }
      });
    } else {
      startFallbackCountdown();
    }

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [isPremium]);

  if (!unlocked) {
    const progressPct = ((5 - secondsLeft) / 5) * 100;
    return (
      <BottomSheet title="Watch Rewarded Ad" onClose={onClose}>
        <div className="ad">
          <div>Sponsored Rewarded Video</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>(AdMob Rewarded Ad Unit)</div>
          <div className="big">{secondsLeft > 0 ? `${secondsLeft}s` : 'Ready!'}</div>
        </div>
        <div className="pr">
          <i style={{ width: `${progressPct}%` }} />
        </div>
        <button
          className="btn"
          disabled={adRunning || secondsLeft > 0}
          onClick={() => setUnlocked(true)}
        >
          {secondsLeft > 0 ? 'Unlocking contact…' : 'Show Contact Number'}
        </button>

        <button className="btn g" onClick={onOpenPremium}>
          <Crown size={17} color="var(--o)" /> Remove Ads — ₹79/mo or ₹699/yr
        </button>
        <p style={{ textAlign: 'center', color: 'var(--m)', fontSize: 12.5, marginTop: 10 }}>
          Rewarded ads keep Rently free for everyone.
        </p>
      </BottomSheet>
    );
  }

  const waMessage = itemTitle
    ? `Hi ${targetName}, I saw "${itemTitle}" on Rently and would like to connect.`
    : `Hi ${targetName}, connecting with you via Rently.`;

  return (
    <BottomSheet title={targetName} onClose={onClose}>
      <div className="big">{targetPhone}</div>
      <button className="btn" onClick={() => (window.location.href = `tel:${targetPhone}`)}>
        <Phone size={18} /> Call Now
      </button>
      <button className="btn g" onClick={() => openWhatsApp(targetPhone, waMessage)}>
        <MessageCircle size={18} color="var(--g)" /> Chat on WhatsApp
      </button>

      <div className="box" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <ShieldAlert size={20} color="var(--o)" style={{ marginTop: 2 }} />
        <div>
          <b className="bx-t" style={{ marginBottom: 4 }}>
            Stay safe
          </b>
          <span style={{ fontSize: 13, color: 'var(--m)', lineHeight: 1.5 }}>
            Meet in a public place and inspect the item &amp; documents before paying any advance.
          </span>
        </div>
      </div>
    </BottomSheet>
  );
}
