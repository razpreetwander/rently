import { useState } from 'react';
import { Crown, LogOut, MapPin, ShieldCheck } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { hasActivePremium } from '../services/billingAndAds';
import { formatINR, getCurrentCoords } from '../utils/geo';
import type { PrimaryIntent, RentalQuery, UserProfile } from '../types';

interface ProfileSheetProps {
  profile: UserProfile;
  sentQueries: RentalQuery[];
  onClose: () => void;
  onSaveProfile: (next: UserProfile) => void;
  onOpenKyc: () => void;
  onOpenPremium: () => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export function ProfileSheet({
  profile,
  sentQueries,
  onClose,
  onSaveProfile,
  onOpenKyc,
  onOpenPremium,
  onLogout,
  onToast,
}: ProfileSheetProps) {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState(profile.city);
  const [intent, setIntent] = useState<PrimaryIntent>(profile.primaryIntent);
  const isPremium = hasActivePremium(profile);

  const handleSave = () => {
    if (!name.trim() || !/^\d{10}$/.test(phone.trim()) || !city.trim()) {
      return onToast('Enter valid name, 10-digit mobile, and city');
    }
    onSaveProfile({
      ...profile,
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      primaryIntent: intent,
    });
    onToast('Profile updated');
    onClose();
  };

  const handleUpdateGps = async () => {
    try {
      const p = await getCurrentCoords();
      onSaveProfile({ ...profile, lat: p.lat, lng: p.lng });
      onToast('GPS location updated');
    } catch {
      onToast('Could not access GPS');
    }
  };

  return (
    <BottomSheet title="Your Profile" onClose={onClose}>
      <div className="box" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <ShieldCheck size={30} color={profile.kyc ? 'var(--g)' : 'var(--o)'} />
        <div style={{ flex: 1 }}>
          <b className="bx-t" style={{ marginBottom: 2 }}>
            {profile.kyc ? 'Aadhaar KYC Verified' : 'Standard Account (No KYC yet)'}
          </b>
          <span style={{ fontSize: 12.5, color: 'var(--m)' }}>
            {profile.kyc
              ? `Aadhaar ending XXXX${profile.aadhaarLast4 || ''} verified for > ₹5,000 items.`
              : 'Required only for items above ₹5,000. Items ≤ ₹5,000 need no KYC.'}
          </span>
        </div>
        {!profile.kyc && (
          <button className="chip" onClick={onOpenKyc}>
            Verify
          </button>
        )}
      </div>

      <div className="box" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Crown size={28} color="var(--o)" />
        <div style={{ flex: 1 }}>
          <b className="bx-t" style={{ marginBottom: 2 }}>
            {isPremium ? 'Rently Premium Active' : 'Remove Rewarded Ads'}
          </b>
          <span style={{ fontSize: 12.5, color: 'var(--m)' }}>
            {isPremium
              ? `${profile.subscription.plan.toUpperCase()} plan · Ad-free contact unlocks`
              : '₹79/month or ₹699/year via Google Play'}
          </span>
        </div>
        <button className="chip on" onClick={onOpenPremium}>
          {isPremium ? 'Active' : 'Upgrade'}
        </button>
      </div>

      <label className="fld">Full Name</label>
      <input className="inp" value={name} onChange={(e) => setName(e.target.value)} />

      <div className="row">
        <div>
          <label className="fld">Mobile Number</label>
          <input
            className="inp"
            type="tel"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div>
          <label className="fld">City / Area</label>
          <input className="inp" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
      </div>

      <label className="fld">Default Home Screen</label>
      <select
        className="inp"
        value={intent}
        onChange={(e) => setIntent(e.target.value as PrimaryIntent)}
      >
        <option value="rent">Rent Items (Leni hai)</option>
        <option value="lend">Lend Items (Deni hai)</option>
      </select>

      <button className="btn" onClick={handleSave}>
        Save Profile
      </button>
      <button className="btn g" onClick={handleUpdateGps}>
        <MapPin size={17} /> Update GPS Location
      </button>

      {sentQueries.length > 0 && (
        <div style={{ marginTop: 22 }}>
          <h2 style={{ fontSize: 18 }}>My Sent Queries ({sentQueries.length})</h2>
          {sentQueries.map((q) => (
            <div className="box" key={q.id} style={{ marginTop: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>{q.listingTitle}</b>
                <span className={`status-pill ${q.status}`}>{q.status}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--m)', marginTop: 4 }}>
                {formatINR(q.listingPrice)}/{q.listingPer} · {q.duration} from {q.startDate}
              </div>
              <div style={{ fontSize: 13, marginTop: 6 }}>{q.message}</div>
            </div>
          ))}
        </div>
      )}

      <button className="btn g" style={{ color: 'var(--r)', marginTop: 22 }} onClick={onLogout}>
        <LogOut size={17} /> Sign Out
      </button>
    </BottomSheet>
  );
}
