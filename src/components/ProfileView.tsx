import { useState } from 'react';
import {
  ChevronRight,
  Crown,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { hasActivePremium } from '../services/billingAndAds';
import { formatINR, getCurrentCoords } from '../utils/geo';
import type { PrimaryIntent, RentalQuery, UserProfile } from '../types';

interface ProfileViewProps {
  profile: UserProfile;
  sentQueries: RentalQuery[];
  myListingsCount: number;
  onSaveProfile: (next: UserProfile) => void;
  onOpenKyc: () => void;
  onOpenPremium: () => void;
  onGoToLend: () => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export function ProfileView({
  profile,
  sentQueries,
  myListingsCount,
  onSaveProfile,
  onOpenKyc,
  onOpenPremium,
  onGoToLend,
  onLogout,
  onToast,
}: ProfileViewProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [queriesOpen, setQueriesOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);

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
    setEditOpen(false);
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
    <div className="profile-page fade-slide">
      <div className="profile-top-bar">
        <h1>Profile</h1>
      </div>

      {/* Rapido-style User Card + KYC Row */}
      <div className="rapido-card">
        <button className="rapido-user-row" onClick={() => setEditOpen(true)}>
          <div className="rapido-avatar">
            <UserIcon size={22} />
          </div>
          <div style={{ flex: 1, textAlign: 'left' }}>
            <div className="rapido-user-name">{profile.name}</div>
            <div className="rapido-user-sub">
              {profile.phone} · {profile.city}
            </div>
          </div>
          <ChevronRight size={19} color="var(--m)" />
        </button>

        <div className="rapido-divider" />

        <button className="rapido-user-row" onClick={onOpenKyc}>
          <div
            className="rapido-avatar"
            style={{
              background: profile.kyc ? '#e8f5e9' : '#fff3e0',
              color: profile.kyc ? 'var(--g)' : 'var(--o)',
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div style={{ flex: 1, textAlign: 'left' }}>
            <div className="rapido-user-name" style={{ fontSize: 15 }}>
              {profile.kyc ? 'Aadhaar KYC Verified' : 'KYC Not Verified'}
            </div>
            <div className="rapido-user-sub">
              {profile.kyc
                ? `Verified (XXXX${profile.aadhaarLast4 || ''}) · All items unlocked`
                : 'No KYC ≤ ₹5,000 · Tap to verify for > ₹5,000'}
            </div>
          </div>
          <ChevronRight size={19} color="var(--m)" />
        </button>
      </div>

      {/* Rapido-style Clean Menu List */}
      <div className="rapido-menu">
        <button className="rapido-menu-item" onClick={onOpenPremium}>
          <Crown size={20} color="var(--o)" />
          <div className="rapido-menu-text">
            <span>Rental Pass (Ad-Free)</span>
            <small>
              {isPremium
                ? `Active (${profile.subscription.plan}) · Zero Rewarded Ads`
                : '₹79/month or ₹699/year via Google Play'}
            </small>
          </div>
          <span className={`rapido-badge ${isPremium ? 'green' : ''}`}>
            {isPremium ? 'ACTIVE' : 'GO AD-FREE'}
          </span>
          <ChevronRight size={18} color="var(--m)" />
        </button>

        <button className="rapido-menu-item" onClick={() => setQueriesOpen(true)}>
          <MessageSquare size={20} />
          <div className="rapido-menu-text">
            <span>My Sent Queries</span>
            <small>Track your rental requests &amp; replies</small>
          </div>
          {sentQueries.length > 0 && (
            <span className="rapido-count">{sentQueries.length}</span>
          )}
          <ChevronRight size={18} color="var(--m)" />
        </button>

        <button className="rapido-menu-item" onClick={onGoToLend}>
          <Package size={20} />
          <div className="rapido-menu-text">
            <span>My Listed Items</span>
            <small>Manage items you are lending &amp; incoming queries</small>
          </div>
          {myListingsCount > 0 && (
            <span className="rapido-count">{myListingsCount}</span>
          )}
          <ChevronRight size={18} color="var(--m)" />
        </button>

        <button className="rapido-menu-item" onClick={() => setEditOpen(true)}>
          <Home size={20} />
          <div className="rapido-menu-text">
            <span>Default Home Mode</span>
            <small>
              Opens on{' '}
              <b>{profile.primaryIntent === 'lend' ? 'Lend (Deni hai)' : 'Rent (Leni hai)'}</b>
            </small>
          </div>
          <ChevronRight size={18} color="var(--m)" />
        </button>

        <button className="rapido-menu-item" onClick={handleUpdateGps}>
          <MapPin size={20} />
          <div className="rapido-menu-text">
            <span>Update GPS Location</span>
            <small>Refresh nearby distance accuracy</small>
          </div>
          <ChevronRight size={18} color="var(--m)" />
        </button>

        <button className="rapido-menu-item" onClick={() => setSafetyOpen(true)}>
          <HelpCircle size={20} />
          <div className="rapido-menu-text">
            <span>Safety &amp; KYC Rules</span>
            <small>₹5,000 KYC threshold &amp; safe meetup tips</small>
          </div>
          <ChevronRight size={18} color="var(--m)" />
        </button>

        <button className="rapido-menu-item danger" onClick={onLogout}>
          <LogOut size={20} />
          <div className="rapido-menu-text">
            <span>Sign Out</span>
            <small>{profile.email || 'Switch Google account'}</small>
          </div>
          <ChevronRight size={18} color="var(--m)" />
        </button>
      </div>

      {editOpen && (
        <BottomSheet title="Edit Profile" onClose={() => setEditOpen(false)}>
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
            Save Changes
          </button>
        </BottomSheet>
      )}

      {queriesOpen && (
        <BottomSheet title={`My Sent Queries (${sentQueries.length})`} onClose={() => setQueriesOpen(false)}>
          {sentQueries.length === 0 ? (
            <div className="empty" style={{ padding: '32px 16px' }}>
              <MessageSquare size={38} />
              <b style={{ display: 'block', color: 'var(--t)', marginBottom: 4 }}>
                No queries sent yet
              </b>
              Tap any item on the Rent tab and send a rental query to the owner.
            </div>
          ) : (
            sentQueries.map((q) => (
              <div className="box" key={q.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <b>{q.listingTitle}</b>
                  <span className={`status-pill ${q.status}`}>{q.status}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--m)', marginTop: 4 }}>
                  {formatINR(q.listingPrice)}/{q.listingPer} · {q.duration} from {q.startDate}
                </div>
                <div style={{ fontSize: 13, marginTop: 6 }}>{q.message}</div>
              </div>
            ))
          )}
        </BottomSheet>
      )}

      {safetyOpen && (
        <BottomSheet title="Safety & KYC Policy" onClose={() => setSafetyOpen(false)}>
          <div className="box">
            <b className="bx-t">Smart ₹5,000 KYC Rule</b>
            <p style={{ fontSize: 13.5, color: 'var(--m)', lineHeight: 1.55 }}>
              • Items priced <b>₹5,000 or below</b> require <b>no KYC</b>.<br />
              • Items priced <b>above ₹5,000</b> require Aadhaar verification &amp; acknowledgement for both renter and lender safety.
            </p>
          </div>
          <div className="box">
            <b className="bx-t">Safe Meetup Guidelines</b>
            <p style={{ fontSize: 13.5, color: 'var(--m)', lineHeight: 1.55 }}>
              Always meet in a public place, inspect the item thoroughly, and verify documents before paying any deposit or rent.
            </p>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
